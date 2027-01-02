import type {
  CalendarDate,
  CategoryId,
  Id,
  Paise,
  TransactionFilters,
} from "@money-manager/shared";
import { type Collection, type Db, type Filter, ObjectId, type WithId } from "mongodb";
import { AGGREGATION_MAX_TIME_MS } from "../../db/client.js";
import {
  decodeDateCursor,
  decodeDeletedAtCursor,
  encodeDateCursor,
  encodeDeletedAtCursor,
} from "../../db/cursor.js";
import {
  duplicateKeyIndexName,
  isDuplicateKeyError,
  translateDriverError,
} from "../../db/errors.js";
import { containsIgnoringCase } from "../../db/regex.js";
import type { DbSession } from "../../db/transaction.js";
import { deleteOwnedVersioned, updateOwnedVersioned } from "../../db/versioned-write.js";
import {
  insertBillPayment,
  type NewBillPayment,
  removeBillPayment,
} from "./bill-payments.repository.js";
import {
  earliestTransactionDate,
  type FigureScope,
  spentByCategory,
  spentByDay,
  spentByMonth,
  totalsIn,
} from "./figures.repository.js";
import { lendingTransactionWrites } from "./lending-transactions.repository.js";
import { findPayees } from "./payees.repository.js";
import {
  TRANSACTIONS_COLLECTION,
  TRANSACTIONS_IDEMPOTENCY_INDEX,
  type TransactionDocument,
} from "./transactions.collection.js";
import type { NewTransaction, Transaction, TransactionChanges } from "./transactions.domain.js";

export type TransactionsRepository = ReturnType<typeof createTransactionsRepository>;

export type TransactionPage = { items: Transaction[]; nextCursor: string | null };
type PageRequest = { limit: number; cursor?: string | undefined };
type Transactions = Collection<TransactionDocument>;
type Owned = Pick<Transaction, "id" | "userId">;

function toTransaction(document: WithId<TransactionDocument>): Transaction {
  return {
    id: document._id.toHexString() as Id,
    userId: document.userId,
    type: document.type,
    amount: document.amount as Paise,
    currency: document.currency,
    categoryId: document.categoryId.toHexString() as CategoryId,
    date: document.date as CalendarDate,
    payee: document.payee,
    note: document.note,
    source:
      document.source.recordId === undefined
        ? { kind: document.source.kind }
        : { kind: document.source.kind, recordId: document.source.recordId.toHexString() as Id },
    deletedAt: document.deletedAt,
    version: document.version,
  };
}

async function findOne(
  transactions: Transactions,
  filter: Filter<TransactionDocument>,
  session?: DbSession,
): Promise<Transaction | null> {
  const document = await transactions.findOne(filter, { session });
  return document === null ? null : toTransaction(document);
}

/**
 * Reads one page of `filter` in `sort` order, one extra item telling whether more follow
 * (DESIGN 6.3). `cursorOf` turns the page's last item into the next cursor.
 */
async function readPage(
  transactions: Transactions,
  query: { filter: Filter<TransactionDocument>; sort: Record<string, 1 | -1>; limit: number },
  cursorOf: (last: Transaction) => string,
): Promise<TransactionPage> {
  const documents = await transactions
    .find(query.filter)
    .sort(query.sort)
    .limit(query.limit + 1)
    .toArray();
  const items = documents.slice(0, query.limit).map(toTransaction);
  const last = items.at(-1);
  const hasMore = documents.length > query.limit && last !== undefined;
  return { items, nextCursor: hasMore ? cursorOf(last) : null };
}

/**
 * The list's filters as a query (FR-5.10): dates inclusive, one category, and the search as plain
 * text anywhere in the note or payee, ignoring case; its special characters match themselves.
 */
function filterQuery(filters: TransactionFilters): Filter<TransactionDocument>[] {
  const parts: Filter<TransactionDocument>[] = [];
  if (filters.from !== undefined) parts.push({ date: { $gte: filters.from } });
  if (filters.to !== undefined) parts.push({ date: { $lte: filters.to } });
  if (filters.categoryId !== undefined) {
    parts.push({ categoryId: new ObjectId(filters.categoryId) });
  }
  if (filters.q !== undefined) {
    const contains = containsIgnoringCase(filters.q);
    parts.push({ $or: [{ note: contains }, { payee: contains }] });
  }
  return parts;
}

/** Transactions: newest date first, then newest `_id`; new items never shift a page (6.3). */
function listPage(
  transactions: Transactions,
  userId: string,
  page: PageRequest,
  filters: TransactionFilters = {},
) {
  const cursor = page.cursor === undefined ? undefined : decodeDateCursor(page.cursor);
  const after: Filter<TransactionDocument> =
    cursor === undefined
      ? {}
      : {
          $or: [
            { date: { $lt: cursor.date } },
            { date: cursor.date, _id: { $lt: new ObjectId(cursor.id) } },
          ],
        };
  const filter: Filter<TransactionDocument> = {
    userId,
    deletedAt: null,
    $and: [after, ...filterQuery(filters)],
  };
  return readPage(
    transactions,
    { filter, sort: { date: -1, _id: -1 }, limit: page.limit },
    (last) => encodeDateCursor({ date: last.date, id: last.id }),
  );
}

/** Every item of a Trash page has a deletion time; one without is an impossible state. */
function trashedAt(transaction: Transaction): Date {
  if (transaction.deletedAt === null)
    throw new Error("A Trash page held a transaction not in the Trash");
  return transaction.deletedAt;
}

/** The Trash: newest deletion first, then newest `_id` (DESIGN 6.3, 5.4). */
function listTrashPage(transactions: Transactions, userId: string, page: PageRequest) {
  const cursor = page.cursor === undefined ? undefined : decodeDeletedAtCursor(page.cursor);
  const after: Filter<TransactionDocument> =
    cursor === undefined
      ? { deletedAt: { $ne: null } }
      : {
          $or: [
            { deletedAt: { $ne: null, $lt: cursor.deletedAt } },
            { deletedAt: cursor.deletedAt, _id: { $lt: new ObjectId(cursor.id) } },
          ],
        };
  const sort = { deletedAt: -1, _id: -1 } as const;
  return readPage(transactions, { filter: { userId, ...after }, sort, limit: page.limit }, (last) =>
    encodeDeletedAtCursor({ deletedAt: trashedAt(last), id: last.id }),
  );
}

/**
 * Saves a new transaction. If one with the same retry key was saved first (a parallel retry),
 * the unique index refuses this one and the saved one comes back instead (DESIGN 6.4, 9.6).
 */
async function insertTransaction(
  transactions: Transactions,
  transaction: NewTransaction,
): Promise<{ transaction: Transaction; created: boolean }> {
  const document = { ...transaction, categoryId: new ObjectId(transaction.categoryId) };
  try {
    const { insertedId } = await transactions.insertOne(document);
    return { transaction: toTransaction({ ...document, _id: insertedId }), created: true };
  } catch (error) {
    const key = transaction.idempotencyKey;
    const retried =
      key !== null &&
      isDuplicateKeyError(error) &&
      duplicateKeyIndexName(error) === TRANSACTIONS_IDEMPOTENCY_INDEX;
    const existing = retried
      ? await findOne(transactions, { userId: transaction.userId, idempotencyKey: key })
      : null;
    if (existing !== null) return { transaction: existing, created: false };
    return translateDriverError(error);
  }
}

/** Sets `fields` when `version` still matches; stale → `StaleRecordError` (DESIGN 4.7). */
async function updateVersioned(
  db: Db,
  transaction: Owned & { version: number },
  fields: Partial<TransactionDocument>,
): Promise<Transaction> {
  const updated = await updateOwnedVersioned(
    db.collection(TRANSACTIONS_COLLECTION),
    transaction,
    fields,
  );
  return toTransaction(updated as WithId<TransactionDocument>);
}

function toDocumentChanges(changes: TransactionChanges): Partial<TransactionDocument> {
  const { categoryId, ...rest } = changes;
  return categoryId === undefined ? rest : { ...rest, categoryId: new ObjectId(categoryId) };
}

const objectId = (id: Id) => new ObjectId(id);

/**
 * Income and expense totals of the transactions that count toward the balance: not trashed and
 * dated on or after the opening balance date (FR-9.13, FR-9.15, FR-9.17), added up by MongoDB.
 */
async function balanceTotals(
  transactions: Transactions,
  userId: string,
  openingDate: CalendarDate,
) {
  const groups = await transactions
    .aggregate<{ _id: "income" | "expense"; total: number }>(
      [
        { $match: { userId, deletedAt: null, date: { $gte: openingDate } } },
        { $group: { _id: "$type", total: { $sum: "$amount" } } },
      ],
      { maxTimeMS: AGGREGATION_MAX_TIME_MS },
    )
    .toArray();
  const totalOf = (type: "income" | "expense") =>
    (groups.find((group) => group._id === type)?.total ?? 0) as Paise;
  return { income: totalOf("income"), expense: totalOf("expense") };
}

/** Moves every transaction of one category to another, trashed ones too (FR-5.8). */
type CategoryMove = { from: CategoryId; to: CategoryId; now: Date };

/** Each moved transaction gets a new version, so an edit opened before the move is stale (4.7). */
async function moveToCategory(
  transactions: Transactions,
  userId: string,
  options: { move: CategoryMove; session?: DbSession | undefined },
): Promise<void> {
  const { move, session } = options;
  await transactions.updateMany(
    { userId, categoryId: new ObjectId(move.from) },
    { $set: { categoryId: new ObjectId(move.to), updatedAt: move.now }, $inc: { version: 1 } },
    { session },
  );
}

/**
 * Transactions collection access (DESIGN 5.3). Every query filters by `userId` (DESIGN 4.5);
 * only the Trash functions see trashed ones. Documents leave as plain `Transaction` objects.
 */
export function createTransactionsRepository({ db }: { db: Db }) {
  const transactions = db.collection<TransactionDocument>(TRANSACTIONS_COLLECTION);
  const at = (owned: Owned, version: number) => ({ ...owned, version });

  return {
    findByIdempotencyKey: (userId: string, key: string) =>
      findOne(transactions, { userId, idempotencyKey: key }),
    /** A transaction of this user that isn't in the Trash, or null (FR-9.25). */
    findById: (userId: string, id: Id, session?: DbSession) =>
      findOne(transactions, { _id: objectId(id), userId, deletedAt: null }, session),
    /** A transaction of this user, in the Trash or not, or null. */
    findIncludingTrash: (userId: string, id: Id) =>
      findOne(transactions, { _id: objectId(id), userId }),
    insertTransaction: (transaction: NewTransaction) =>
      insertTransaction(transactions, transaction),
    listPage: (userId: string, page: PageRequest, filters?: TransactionFilters) =>
      listPage(transactions, userId, page, filters),
    listTrashPage: (userId: string, page: PageRequest) => listTrashPage(transactions, userId, page),
    updateTransaction: (transaction: Owned, version: number, changes: TransactionChanges) =>
      updateVersioned(db, at(transaction, version), toDocumentChanges(changes)),
    /** Moves to the Trash (`deletedAt` = now) or back out of it (`null`), FR-9.25, FR-9.26. */
    setDeletedAt: (
      transaction: Owned,
      version: number,
      change: { deletedAt: Date | null; now: Date },
    ) =>
      updateVersioned(db, at(transaction, version), {
        deletedAt: change.deletedAt,
        updatedAt: change.now,
      }),
    /** Whether any transaction, trashed ones included, uses the category (FR-5.7, FR-5.8). */
    hasTransactionsInCategory: async (userId: string, categoryId: CategoryId) =>
      (await transactions.countDocuments(
        { userId, categoryId: new ObjectId(categoryId) },
        { limit: 1 },
      )) > 0,
    /** Turns bill payments into manual transactions when their bill is deleted (FR-7.17). */
    makeManual: async (userId: string, ids: readonly Id[], now: Date, session?: DbSession) => {
      if (ids.length === 0) return;
      await transactions.updateMany(
        { userId, _id: { $in: ids.map(objectId) } },
        { $set: { source: { kind: "manual" }, updatedAt: now }, $inc: { version: 1 } },
        { session },
      );
    },
    insertBillPayment: (payment: NewBillPayment, session: DbSession) =>
      insertBillPayment(transactions, payment, session),
    removeBillPayment: (owned: { userId: string; id: Id }, session: DbSession) =>
      removeBillPayment(transactions, owned, session),
    ...lendingTransactionWrites(transactions),
    moveToCategory: (userId: string, move: CategoryMove, session?: DbSession) =>
      moveToCategory(transactions, userId, { move, session }),
    findPayees: (userId: string, prefix: string) => findPayees(transactions, userId, prefix),
    totalsIn: (scope: FigureScope) => totalsIn(transactions, scope),
    spentByCategory: (scope: FigureScope) => spentByCategory(transactions, scope),
    spentByDay: (scope: FigureScope) => spentByDay(transactions, scope),
    spentByMonth: (scope: FigureScope) => spentByMonth(transactions, scope),
    earliestTransactionDate: (userId: string) => earliestTransactionDate(transactions, userId),
    balanceTotals: (userId: string, openingDate: CalendarDate) =>
      balanceTotals(transactions, userId, openingDate),
    deletePermanently: (transaction: Owned, version: number) =>
      deleteOwnedVersioned(db.collection(TRANSACTIONS_COLLECTION), at(transaction, version)),
  };
}
