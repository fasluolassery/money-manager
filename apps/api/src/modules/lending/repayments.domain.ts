import type { CategoryId, Id } from "@money-manager/shared";
import { NotFoundError } from "../../errors.js";
import type { NewTransaction, TransactionChanges } from "../transactions/transactions.domain.js";
import {
  buildRecordTransaction,
  type LendingChanges,
  type LendingRecord,
  type Repayment,
  settledAtAfterChange,
  transactionTypeFor,
} from "./lending.domain.js";

/** The repayment with this id, or `404` when the record has none (FR-8.10, FR-8.13). */
export function findRepayment(record: Pick<LendingRecord, "repayments">, id: Id): Repayment {
  const repayment = record.repayments.find((r) => r.id === id);
  if (repayment === undefined) throw new NotFoundError();
  return repayment;
}

/** The repayment saved before with this retry key, if any (DESIGN 6.4). */
export function repaymentWithKey(
  record: Pick<LendingRecord, "repayments">,
  key: string | undefined,
): Repayment | undefined {
  return key === undefined ? undefined : record.repayments.find((r) => r.idempotencyKey === key);
}

/**
 * The record's repayments after a change, oldest first, and whether it's settled now (FR-8.5,
 * FR-8.6): repaying the rest settles it; an edit or delete that leaves some owing opens it again.
 */
export function repaymentChanges(
  record: LendingRecord,
  repayments: Repayment[],
  now: Date,
): LendingChanges {
  const sorted = [...repayments].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return {
    repayments: sorted,
    settledAt: settledAtAfterChange({ ...record, repayments: sorted }, now),
    updatedAt: now,
  };
}

/**
 * A repayment's transaction in the Lending category (FR-8.8): income when someone repays me, an
 * expense when I repay, on the repayment's date, with the person as the payee.
 */
export function buildRepaymentTransaction(
  record: Pick<LendingRecord, "userId" | "direction" | "person">,
  repayment: Pick<Repayment, "amount" | "date">,
  made: { categoryId: CategoryId; now: Date },
): NewTransaction {
  return {
    ...buildRecordTransaction(
      { ...record, amount: repayment.amount, date: repayment.date, note: null },
      made,
    ),
    type: transactionTypeFor(record.direction, "repayment"),
  };
}

/** A repayment's transaction after an edit (FR-8.10). */
export function repaymentTransactionChanges(
  repayment: Pick<Repayment, "amount" | "date">,
  now: Date,
): TransactionChanges {
  return { amount: repayment.amount, date: repayment.date, updatedAt: now };
}
