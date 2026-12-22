import type { Id } from "@money-manager/shared";
import { type Collection, ObjectId } from "mongodb";
import type { DbSession } from "../../db/transaction.js";
import type { TransactionDocument } from "./transactions.collection.js";
import type { NewTransaction, TransactionChanges } from "./transactions.domain.js";

/** A Lending transaction to save, with the id it gets and the record it belongs to (FR-8.8). */
export type NewLendingTransaction = {
  id: Id;
  transaction: NewTransaction;
  recordId: Id;
  repaymentId?: Id;
};

type Owner = { userId: string };

/** Saves a record's or a repayment's transaction in the same DB transaction (DESIGN 4.6). */
export async function insertLendingTransaction(
  transactions: Collection<TransactionDocument>,
  linked: NewLendingTransaction,
  session: DbSession,
): Promise<void> {
  const source: TransactionDocument["source"] = {
    kind: "lending",
    recordId: new ObjectId(linked.recordId),
    ...(linked.repaymentId === undefined ? {} : { repaymentId: new ObjectId(linked.repaymentId) }),
  };
  const { categoryId, ...fields } = linked.transaction;
  await transactions.insertOne(
    { ...fields, _id: new ObjectId(linked.id), categoryId: new ObjectId(categoryId), source },
    { session },
  );
}

/**
 * Brings a Lending transaction in line with its record or repayment after an edit (FR-8.10). It
 * has no version of its own to check, since only its record changes it; the version still moves
 * on so open lists see the change (DESIGN 4.7).
 */
export async function updateLendingTransaction(
  transactions: Collection<TransactionDocument>,
  owned: Owner & { id: Id },
  changes: TransactionChanges,
  session: DbSession,
): Promise<void> {
  const { categoryId, ...fields } = changes;
  await transactions.updateOne(
    { _id: new ObjectId(owned.id), userId: owned.userId, "source.kind": "lending" },
    {
      $set: categoryId === undefined ? fields : { ...fields, categoryId: new ObjectId(categoryId) },
      $inc: { version: 1 },
    },
    { session },
  );
}

/** Removes Lending transactions for good, in the Trash or not (FR-8.13, FR-8.14). */
export async function removeLendingTransactions(
  transactions: Collection<TransactionDocument>,
  owner: Owner,
  ids: readonly Id[],
  session: DbSession,
): Promise<void> {
  if (ids.length === 0) return;
  await transactions.deleteMany(
    {
      userId: owner.userId,
      _id: { $in: ids.map((id) => new ObjectId(id)) },
      "source.kind": "lending",
    },
    { session },
  );
}

/** The Lending writes, bound to the collection, for the transactions repository to spread. */
export function lendingTransactionWrites(transactions: Collection<TransactionDocument>) {
  return {
    insertLendingTransaction: (linked: NewLendingTransaction, session: DbSession) =>
      insertLendingTransaction(transactions, linked, session),
    updateLendingTransaction: (
      owned: Owner & { id: Id },
      changes: TransactionChanges,
      session: DbSession,
    ) => updateLendingTransaction(transactions, owned, changes, session),
    removeLendingTransactions: (userId: string, ids: readonly Id[], session: DbSession) =>
      removeLendingTransactions(transactions, { userId }, ids, session),
  };
}
