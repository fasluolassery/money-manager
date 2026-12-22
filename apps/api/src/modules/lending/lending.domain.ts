import {
  type CalendarDate,
  type Id,
  type LendingDirection,
  type Paise,
  RULE_MESSAGES,
  subtractPaise,
  sumPaise,
  type TransactionType,
} from "@money-manager/shared";
import { RuleViolationError } from "../../errors.js";

/** One repayment, embedded in its record (DESIGN 5.3), FR-8.3. */
export type Repayment = {
  id: Id;
  amount: Paise;
  date: CalendarDate;
  transactionId: Id;
};

/** A lending record as the service works with it (DESIGN 5.3), FR-8.1. */
export type LendingRecord = {
  id: Id;
  userId: string;
  person: string;
  direction: LendingDirection;
  amount: Paise;
  date: CalendarDate;
  dueDate: CalendarDate | null;
  note: string | null;
  transactionId: Id;
  repayments: Repayment[];
  settledAt: Date | null;
  version: number;
};

type Amounts = Pick<LendingRecord, "amount" | "repayments">;

/** Everything repaid so far (FR-8.5). */
export function totalRepaid(record: Pick<LendingRecord, "repayments">): Paise {
  return sumPaise(record.repayments.map((repayment) => repayment.amount));
}

/** The original amount less what's been repaid (FR-8.5); never negative, given the checks below. */
export function remainingAmount(record: Amounts): Paise {
  return subtractPaise(record.amount, totalRepaid(record));
}

/** A record is settled once nothing remains (FR-8.6). */
export function isSettled(record: Amounts): boolean {
  return remainingAmount(record) <= 0;
}

/** Past its due date and not settled (FR-8.7); a record without a due date is never overdue. */
export function isOverdue(
  record: Amounts & Pick<LendingRecord, "dueDate">,
  today: CalendarDate,
): boolean {
  return record.dueDate !== null && record.dueDate < today && !isSettled(record);
}

/**
 * A repayment can't be larger than the amount remaining (FR-8.4). When editing a repayment, its
 * own current amount counts as not yet repaid, so it's left out of the check.
 */
export function checkRepayment(record: Amounts, amount: Paise, excludingRepaymentId?: Id): void {
  const others = {
    ...record,
    repayments: record.repayments.filter((repayment) => repayment.id !== excludingRepaymentId),
  };
  if (amount > remainingAmount(others)) {
    throw new RuleViolationError(RULE_MESSAGES.repaymentTooLarge);
  }
}

/** The original amount can't go below the total already repaid (FR-8.11). */
export function checkAmountChange(
  record: Pick<LendingRecord, "repayments">,
  newAmount: Paise,
): void {
  if (newAmount < totalRepaid(record)) {
    throw new RuleViolationError(RULE_MESSAGES.lendingAmountBelowRepaid);
  }
}

/** The money movement a transaction records: the record itself, or a repayment (FR-8.8). */
export type LendingEvent = "record" | "repayment";

/**
 * The transaction each movement creates in the Lending category (FR-8.8): lending is an expense
 * and being repaid is income; borrowing is income and repaying is an expense.
 */
export function transactionTypeFor(
  direction: LendingDirection,
  event: LendingEvent,
): TransactionType {
  const outgoing = (direction === "lent") === (event === "record");
  return outgoing ? "expense" : "income";
}

/**
 * When the record counts as settled after a change (FR-8.6): it keeps the time it was first
 * settled, becomes settled `now` when the remaining amount reaches zero, and opens again (null)
 * when an edit brings it back above zero.
 */
export function settledAtAfterChange(
  record: Amounts & Pick<LendingRecord, "settledAt">,
  now: Date,
): Date | null {
  if (!isSettled(record)) return null;
  return record.settledAt ?? now;
}
