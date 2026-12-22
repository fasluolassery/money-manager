import type { Id } from "@money-manager/shared";
import { type Collection, ObjectId } from "mongodb";
import type { DbSession } from "../../db/transaction.js";
import type { TransactionDocument } from "./transactions.collection.js";
import type { NewTransaction } from "./transactions.domain.js";

/** A bill payment to save: a new transaction that names the cycle it pays (DESIGN 5.3). */
export type NewBillPayment = { transaction: NewTransaction; billCycleId: Id };

/** Saves a bill payment inside the paying transaction (FR-7.13, DESIGN 4.6); returns its id. */
export async function insertBillPayment(
  transactions: Collection<TransactionDocument>,
  payment: NewBillPayment,
  session: DbSession,
): Promise<Id> {
  const { transaction, billCycleId } = payment;
  const { insertedId } = await transactions.insertOne(
    {
      ...transaction,
      categoryId: new ObjectId(transaction.categoryId),
      source: { kind: "bill", billCycleId: new ObjectId(billCycleId) },
    },
    { session },
  );
  return insertedId.toHexString() as Id;
}

/**
 * Removes a bill payment for good when its cycle is undone (FR-7.19), whether or not it's in the
 * Trash. Only a transaction that still comes from a bill is removed.
 */
export async function removeBillPayment(
  transactions: Collection<TransactionDocument>,
  owned: { userId: string; id: Id },
  session: DbSession,
): Promise<void> {
  await transactions.deleteOne(
    { _id: new ObjectId(owned.id), userId: owned.userId, "source.kind": "bill" },
    { session },
  );
}
