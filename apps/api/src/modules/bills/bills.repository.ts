import type { CalendarDate, CategoryId, Id, Paise } from "@money-manager/shared";
import { type Collection, type Db, type Filter, ObjectId, type WithId } from "mongodb";
import { duplicateKeyIndexName, isDuplicateKeyError } from "../../db/errors.js";
import type { DbSession } from "../../db/transaction.js";
import { deleteOwnedVersioned, updateOwnedVersioned } from "../../db/versioned-write.js";
import { StaleRecordError } from "../../errors.js";
import {
  BILL_CYCLES_COLLECTION,
  BILLS_COLLECTION,
  BILLS_IDEMPOTENCY_INDEX,
  type BillCycleDocument,
  type BillDocument,
} from "./bills.collection.js";
import type { Bill, BillChanges, BillCycle, NewBill, NewBillCycle } from "./bills.domain.js";

export type BillsRepository = ReturnType<typeof createBillsRepository>;
type Bills = Collection<BillDocument>;
type Cycles = Collection<BillCycleDocument>;
type Owned = { id: Id; userId: string };

function toBill(document: WithId<BillDocument>): Bill {
  return {
    id: document._id.toHexString() as Id,
    userId: document.userId,
    name: document.name,
    amount: document.amount as Paise,
    categoryId: document.categoryId.toHexString() as CategoryId,
    frequency: document.frequency,
    dueDay: document.dueDay,
    nextDueDate: document.nextDueDate as CalendarDate,
    paused: document.paused,
    note: document.note,
    version: document.version,
  };
}

function toCycle(document: WithId<BillCycleDocument>): BillCycle {
  return {
    id: document._id.toHexString() as Id,
    dueDate: document.dueDate as CalendarDate,
    status: document.status,
    amount: document.amount as Paise | null,
    transactionId:
      document.transactionId === null ? null : (document.transactionId.toHexString() as Id),
  };
}

async function findOne(
  bills: Bills,
  filter: Filter<BillDocument>,
  session?: DbSession,
): Promise<Bill | null> {
  const document = await bills.findOne(filter, { session });
  return document === null ? null : toBill(document);
}

/** Bills matching `filter`, next due first, which the `{ userId, nextDueDate }` index serves. */
async function findNextDueFirst(bills: Bills, filter: Filter<BillDocument>): Promise<Bill[]> {
  return (await bills.find(filter).sort({ nextDueDate: 1, _id: 1 }).toArray()).map(toBill);
}

/** Saves a new bill; a parallel retry with the same key returns the one saved first (6.4). */
async function insertBill(bills: Bills, bill: NewBill): Promise<{ bill: Bill; created: boolean }> {
  const document: BillDocument = { ...bill, categoryId: new ObjectId(bill.categoryId) };
  try {
    const { insertedId } = await bills.insertOne(document);
    return { bill: toBill({ ...document, _id: insertedId }), created: true };
  } catch (error) {
    const retried =
      bill.idempotencyKey !== null &&
      isDuplicateKeyError(error) &&
      duplicateKeyIndexName(error) === BILLS_IDEMPOTENCY_INDEX;
    if (!retried) throw error;
    const existing = await findOne(bills, {
      userId: bill.userId,
      idempotencyKey: bill.idempotencyKey,
    });
    if (existing === null) throw error;
    return { bill: existing, created: false };
  }
}

/**
 * Saves a closed cycle. The unique `{ billId, dueDate }` index refuses a second close of the same
 * cycle, such as paying it from two devices at once, so the whole action rolls back with `409`
 * (DESIGN 4.7, 5.4).
 */
async function insertCycle(cycles: Cycles, cycle: NewBillCycle, session: DbSession) {
  const { id, billId, transactionId, ...rest } = cycle;
  try {
    await cycles.insertOne(
      {
        ...rest,
        _id: new ObjectId(id),
        billId: new ObjectId(billId),
        transactionId: transactionId === null ? null : new ObjectId(transactionId),
      },
      { session },
    );
  } catch (error) {
    if (isDuplicateKeyError(error)) throw new StaleRecordError();
    throw error;
  }
}

function toDocumentChanges(changes: BillChanges): Partial<BillDocument> {
  const { categoryId, ...rest } = changes;
  return categoryId === undefined ? rest : { ...rest, categoryId: new ObjectId(categoryId) };
}

/**
 * Bills and their cycles (DESIGN 5.3). Every query filters by `userId` (DESIGN 4.5); documents
 * leave as plain `Bill` and `BillCycle` objects.
 */
export function createBillsRepository({ db }: { db: Db }) {
  const bills: Bills = db.collection<BillDocument>(BILLS_COLLECTION);
  const cycles: Cycles = db.collection<BillCycleDocument>(BILL_CYCLES_COLLECTION);
  const at = (owned: Owned, version: number) => ({ ...owned, version });

  return {
    findById: (userId: string, id: Id, session?: DbSession) =>
      findOne(bills, { _id: new ObjectId(id), userId }, session),
    findByIdempotencyKey: (userId: string, key: string) =>
      findOne(bills, { userId, idempotencyKey: key }),
    /** Every bill of the user, next due first (DESIGN 5.4). */
    listByUser: (userId: string) => findNextDueFirst(bills, { userId }),
    /** Running bills due on or before `through` (FR-7.8, FR-7.9). */
    listDue: (userId: string, through: CalendarDate) =>
      findNextDueFirst(bills, { userId, paused: false, nextDueDate: { $lte: through } }),
    insertBill: (bill: NewBill) => insertBill(bills, bill),
    updateBill: async (bill: Owned, version: number, changes: BillChanges, session?: DbSession) =>
      toBill(
        (await updateOwnedVersioned(
          db.collection(BILLS_COLLECTION),
          at(bill, version),
          toDocumentChanges(changes),
          { session },
        )) as WithId<BillDocument>,
      ),
    deleteBill: (bill: Owned, version: number, session?: DbSession) =>
      deleteOwnedVersioned(db.collection(BILLS_COLLECTION), at(bill, version), { session }),
    /** The bill's cycles, newest due date first (FR-7.18). */
    listCycles: async (userId: string, billId: Id, session?: DbSession) =>
      (
        await cycles
          .find({ userId, billId: new ObjectId(billId) }, { session })
          .sort({ dueDate: -1 })
          .toArray()
      ).map(toCycle),
    /** A fresh id for a cycle, so its payment can name it before it's saved (DESIGN 5.3). */
    newCycleId: () => new ObjectId().toHexString() as Id,
    insertCycle: (cycle: NewBillCycle, session: DbSession) => insertCycle(cycles, cycle, session),
    /** The cycle with the latest due date, the only one that can be undone (FR-7.19). */
    latestCycle: async (userId: string, billId: Id, session?: DbSession) => {
      const document = await cycles.findOne(
        { userId, billId: new ObjectId(billId) },
        { sort: { dueDate: -1 }, session },
      );
      return document === null ? null : toCycle(document);
    },
    deleteCycle: (cycle: Owned, session: DbSession) =>
      cycles.deleteOne({ _id: new ObjectId(cycle.id), userId: cycle.userId }, { session }),
    deleteCycles: (userId: string, billId: Id, session?: DbSession) =>
      cycles.deleteMany({ userId, billId: new ObjectId(billId) }, { session }),
    /** Whether any bill uses the category (FR-5.8). */
    hasBillsInCategory: async (userId: string, categoryId: CategoryId) =>
      (await bills.countDocuments({ userId, categoryId: new ObjectId(categoryId) }, { limit: 1 })) >
      0,
    /** Moves every bill of one category to another; each gets a new version (DESIGN 4.7). */
    moveToCategory: (
      userId: string,
      move: { from: CategoryId; to: CategoryId; now: Date },
      session?: DbSession,
    ) =>
      bills.updateMany(
        { userId, categoryId: new ObjectId(move.from) },
        { $set: { categoryId: new ObjectId(move.to), updatedAt: move.now }, $inc: { version: 1 } },
        { session },
      ),
  };
}
