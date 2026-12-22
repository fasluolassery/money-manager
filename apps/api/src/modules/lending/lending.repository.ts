import type { CalendarDate, Id, LendingDirection, Paise } from "@money-manager/shared";
import { type Collection, type Db, type Filter, ObjectId, type WithId } from "mongodb";
import { AGGREGATION_MAX_TIME_MS } from "../../db/client.js";
import { duplicateKeyIndexName, isDuplicateKeyError } from "../../db/errors.js";
import { startsWithIgnoringCase } from "../../db/regex.js";
import type { DbSession } from "../../db/transaction.js";
import { deleteOwnedVersioned, updateOwnedVersioned } from "../../db/versioned-write.js";
import {
  LENDING_COLLECTION,
  LENDING_IDEMPOTENCY_INDEX,
  type LendingRecordDocument,
} from "./lending.collection.js";
import type {
  LendingChanges,
  LendingRecord,
  NewLendingRecord,
  Repayment,
} from "./lending.domain.js";

export type LendingRepository = ReturnType<typeof createLendingRepository>;
type Records = Collection<LendingRecordDocument>;
type Owned = { id: Id; userId: string };

/** The most names the person field suggests, like payees (FR-8.2). */
export const PEOPLE_SUGGESTION_LIMIT = 10;

function toRecord(document: WithId<LendingRecordDocument>): LendingRecord {
  return {
    id: document._id.toHexString() as Id,
    userId: document.userId,
    person: document.person,
    direction: document.direction,
    amount: document.amount as Paise,
    date: document.date as CalendarDate,
    dueDate: document.dueDate as CalendarDate | null,
    note: document.note,
    transactionId: document.transactionId.toHexString() as Id,
    repayments: document.repayments.map((repayment) => ({
      id: repayment._id.toHexString() as Id,
      amount: repayment.amount as Paise,
      date: repayment.date as CalendarDate,
      transactionId: repayment.transactionId.toHexString() as Id,
      idempotencyKey: repayment.idempotencyKey,
    })),
    settledAt: document.settledAt,
    version: document.version,
  };
}

async function findOne(
  records: Records,
  filter: Filter<LendingRecordDocument>,
  session?: DbSession,
) {
  const document = await records.findOne(filter, { session });
  return document === null ? null : toRecord(document);
}

/**
 * Saves a new record inside the creating transaction. A parallel retry with the same key is
 * refused by the unique index; that comes back as `false`, so the caller can return the record
 * saved first once this transaction has rolled back (DESIGN 6.4).
 */
async function insertRecord(records: Records, record: NewLendingRecord, session: DbSession) {
  const { id, transactionId, ...fields } = record;
  try {
    await records.insertOne(
      { ...fields, _id: new ObjectId(id), transactionId: new ObjectId(transactionId) },
      { session },
    );
    return true;
  } catch (error) {
    const retried =
      record.idempotencyKey !== null &&
      isDuplicateKeyError(error) &&
      duplicateKeyIndexName(error) === LENDING_IDEMPOTENCY_INDEX;
    if (retried) return false;
    throw error;
  }
}

function toRepaymentDocument(repayment: Repayment) {
  return {
    _id: new ObjectId(repayment.id),
    amount: repayment.amount,
    date: repayment.date,
    transactionId: new ObjectId(repayment.transactionId),
    idempotencyKey: repayment.idempotencyKey,
  };
}

/** Changes as stored: embedded repayments keep ObjectIds (DESIGN 5.3). */
function toDocumentChanges(changes: LendingChanges) {
  const { repayments, ...rest } = changes;
  return repayments === undefined
    ? rest
    : { ...rest, repayments: repayments.map(toRepaymentDocument) };
}

/** Filters for the list (FR-8.16): direction, and open (overdue included) or settled. */
export type LendingFilter = { direction?: LendingDirection; settled?: boolean };

async function listRecords(records: Records, userId: string, filter: LendingFilter) {
  const query: Filter<LendingRecordDocument> = { userId };
  if (filter.direction !== undefined) query.direction = filter.direction;
  if (filter.settled !== undefined) query.settledAt = filter.settled ? { $ne: null } : null;
  const documents = await records.find(query).sort({ date: -1, _id: -1 }).toArray();
  return documents.map(toRecord);
}

/** Names used before that start with `prefix`, most recent record first, once each (FR-8.2). */
async function findPeople(records: Records, userId: string, prefix: string): Promise<string[]> {
  const rows = await records
    .aggregate<{ person: string }>(
      [
        { $match: { userId, person: startsWithIgnoringCase(prefix) } },
        { $sort: { date: -1, createdAt: -1 } },
        {
          $group: {
            _id: { $toLower: "$person" },
            person: { $first: "$person" },
            at: { $first: "$date" },
          },
        },
        { $sort: { at: -1, person: 1 } },
        { $limit: PEOPLE_SUGGESTION_LIMIT },
      ],
      { maxTimeMS: AGGREGATION_MAX_TIME_MS },
    )
    .toArray();
  return rows.map((row) => row.person);
}

/**
 * Lending records with their embedded repayments (DESIGN 5.3). Every query filters by `userId`
 * (DESIGN 4.5); documents leave as plain `LendingRecord` objects.
 */
export function createLendingRepository({ db }: { db: Db }) {
  const records: Records = db.collection<LendingRecordDocument>(LENDING_COLLECTION);
  const versioned = () => db.collection(LENDING_COLLECTION);
  return {
    newId: () => new ObjectId().toHexString() as Id,
    findById: (userId: string, id: Id, session?: DbSession) =>
      findOne(records, { _id: new ObjectId(id), userId }, session),
    findByIdempotencyKey: (userId: string, key: string) =>
      findOne(records, { userId, idempotencyKey: key }),
    list: (userId: string, filter: LendingFilter) => listRecords(records, userId, filter),
    /** Records not settled whose due date is before `today`, longest overdue first (FR-8.7). */
    listOverdue: async (userId: string, today: CalendarDate) =>
      (
        await records
          .find({ userId, settledAt: null, dueDate: { $ne: null, $lt: today } })
          .sort({ dueDate: 1, _id: 1 })
          .toArray()
      ).map(toRecord),
    findPeople: (userId: string, prefix: string) => findPeople(records, userId, prefix),
    insertRecord: (record: NewLendingRecord, session: DbSession) =>
      insertRecord(records, record, session),
    updateRecord: async (
      record: Owned,
      version: number,
      changes: LendingChanges,
      session: DbSession,
    ) =>
      toRecord(
        (await updateOwnedVersioned(
          versioned(),
          { ...record, version },
          toDocumentChanges(changes),
          {
            session,
          },
        )) as WithId<LendingRecordDocument>,
      ),
    deleteRecord: (record: Owned, version: number, session: DbSession) =>
      deleteOwnedVersioned(versioned(), { ...record, version }, { session }),
  };
}
