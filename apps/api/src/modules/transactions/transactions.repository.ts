import type { CalendarDate, CategoryId, Id, Paise } from "@money-manager/shared";
import { type Collection, type Db, type Filter, ObjectId, type WithId } from "mongodb";
import { type DateCursor, decodeDateCursor, encodeDateCursor } from "../../db/cursor.js";
import {
  duplicateKeyIndexName,
  isDuplicateKeyError,
  translateDriverError,
} from "../../db/errors.js";
import type { DbSession } from "../../db/transaction.js";
import { updateOwnedVersioned } from "../../db/versioned-write.js";
import {
  TRANSACTIONS_COLLECTION,
  TRANSACTIONS_IDEMPOTENCY_INDEX,
  type TransactionDocument,
} from "./transactions.collection.js";
import type { NewTransaction, Transaction, TransactionChanges } from "./transactions.domain.js";

export type TransactionsRepository = ReturnType<typeof createTransactionsRepository>;

export type TransactionPage = { items: Transaction[]; nextCursor: string | null };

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
    source: { kind: document.source.kind },
    deletedAt: document.deletedAt,
    version: document.version,
  };
}

/** Transactions sort newest date first, then newest `_id` (DESIGN 6.3). */
const LIST_SORT = { date: -1, _id: -1 } as const;

/** Everything after the cursor in `LIST_SORT` order, so new items never shift a page. */
function afterCursor(cursor: DateCursor): Filter<TransactionDocument> {
  return {
    $or: [
      { date: { $lt: cursor.date } },
      { date: cursor.date, _id: { $lt: new ObjectId(cursor.id) } },
    ],
  };
}

type PageRequest = { limit: number; cursor?: string | undefined };

async function listPage(
  transactions: Collection<TransactionDocument>,
  userId: string,
  page: PageRequest,
): Promise<TransactionPage> {
  const after = page.cursor === undefined ? {} : afterCursor(decodeDateCursor(page.cursor));
  const documents = await transactions
    .find({ userId, deletedAt: null, ...after })
    .sort(LIST_SORT)
    .limit(page.limit + 1)
    .toArray();
  const items = documents.slice(0, page.limit).map(toTransaction);
  const last = items.at(-1);
  const hasMore = documents.length > page.limit && last !== undefined;
  return {
    items,
    nextCursor: hasMore ? encodeDateCursor({ date: last.date, id: last.id }) : null,
  };
}

/** Whether an insert failed only because a retry with the same key was saved first. */
function isRetriedCreate(error: unknown, transaction: NewTransaction): boolean {
  return (
    transaction.idempotencyKey !== null &&
    isDuplicateKeyError(error) &&
    duplicateKeyIndexName(error) === TRANSACTIONS_IDEMPOTENCY_INDEX
  );
}

function toCategoryObjectId(changes: TransactionChanges) {
  const { categoryId, ...rest } = changes;
  return categoryId === undefined ? rest : { ...rest, categoryId: new ObjectId(categoryId) };
}

/**
 * Transactions collection access (DESIGN 5.3). Every query filters by `userId` (DESIGN 4.5),
 * and only the Trash (#21) reads trashed ones. Documents leave as plain `Transaction` objects.
 */
export function createTransactionsRepository({ db }: { db: Db }) {
  const transactions = db.collection<TransactionDocument>(TRANSACTIONS_COLLECTION);

  async function findByIdempotencyKey(userId: string, key: string): Promise<Transaction | null> {
    const document = await transactions.findOne({ userId, idempotencyKey: key });
    return document === null ? null : toTransaction(document);
  }

  return {
    findByIdempotencyKey,

    /** A transaction of this user that isn't in the Trash, or null (FR-9.25). */
    async findById(userId: string, id: Id, session?: DbSession): Promise<Transaction | null> {
      const document = await transactions.findOne(
        { _id: new ObjectId(id), userId, deletedAt: null },
        { session },
      );
      return document === null ? null : toTransaction(document);
    },

    /**
     * Saves a new transaction. If one with the same retry key was saved first (a parallel retry),
     * the unique index refuses this one and the saved one comes back instead (DESIGN 6.4, 9.6).
     */
    async insertTransaction(
      transaction: NewTransaction,
    ): Promise<{ transaction: Transaction; created: boolean }> {
      const document = { ...transaction, categoryId: new ObjectId(transaction.categoryId) };
      try {
        const { insertedId } = await transactions.insertOne(document);
        return { transaction: toTransaction({ ...document, _id: insertedId }), created: true };
      } catch (error) {
        const existing =
          isRetriedCreate(error, transaction) && transaction.idempotencyKey !== null
            ? await findByIdempotencyKey(transaction.userId, transaction.idempotencyKey)
            : null;
        if (existing !== null) return { transaction: existing, created: false };
        return translateDriverError(error);
      }
    },

    /** One page of the user's transactions, excluding the Trash (DESIGN 6.3, FR-9.25). */
    listPage: (userId: string, page: PageRequest) => listPage(transactions, userId, page),

    /** Applies `changes` when `version` still matches; stale → `StaleRecordError` (DESIGN 4.7). */
    async updateTransaction(
      transaction: Pick<Transaction, "id" | "userId">,
      version: number,
      changes: TransactionChanges,
    ): Promise<Transaction> {
      const updated = await updateOwnedVersioned(
        db.collection(TRANSACTIONS_COLLECTION),
        { id: transaction.id, userId: transaction.userId, version },
        toCategoryObjectId(changes),
      );
      return toTransaction(updated as WithId<TransactionDocument>);
    },
  };
}
