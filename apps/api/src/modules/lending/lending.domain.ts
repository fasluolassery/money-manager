import {
  type CalendarDate,
  type CategoryId,
  type CreateLendingBody,
  CURRENCY,
  type Id,
  INITIAL_RECORD_VERSION,
  type LendingDirection,
  type LendingResponse,
  type LendingStatus,
  type Paise,
  RULE_MESSAGES,
  subtractPaise,
  sumPaise,
  type TransactionType,
  type UpdateLendingBody,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import { RuleViolationError, ValidationError } from "../../errors.js";
import type { NewTransaction, TransactionChanges } from "../transactions/transactions.domain.js";

/** One repayment, embedded in its record (DESIGN 5.3), FR-8.3. */
export type Repayment = {
  id: Id;
  amount: Paise;
  date: CalendarDate;
  transactionId: Id;
  /** The retry key it was added with, so a retried add returns it (DESIGN 6.4). */
  idempotencyKey: string | null;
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

/** Where a record stands today (FR-8.6, FR-8.7). */
export function lendingStatus(
  record: Amounts & Pick<LendingRecord, "dueDate">,
  today: CalendarDate,
): LendingStatus {
  if (isSettled(record)) return "settled";
  return isOverdue(record, today) ? "overdue" : "open";
}

/** A due date can't be before the record's own date (FR-9.4), checked on the values after an edit. */
export function assertDueNotBeforeDate(record: Pick<LendingRecord, "date" | "dueDate">): void {
  if (record.dueDate !== null && record.dueDate < record.date) {
    throw new ValidationError([
      { field: "dueDate", message: VALIDATION_MESSAGES.dueDateBeforeDate },
    ]);
  }
}

/** Lent or borrowed can change only while there are no repayments (FR-8.12). */
export function assertDirectionChangeable(
  record: Pick<LendingRecord, "direction" | "repayments">,
  direction: LendingDirection | undefined,
): void {
  if (direction !== undefined && direction !== record.direction && record.repayments.length > 0) {
    throw new RuleViolationError(RULE_MESSAGES.lendingDirectionLocked);
  }
}

/** A new record as `POST /lending` stores it, with its ids chosen up front (FR-8.1). */
export type NewLendingRecord = Omit<LendingRecord, "repayments"> & {
  repayments: [];
  currency: typeof CURRENCY;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function buildNewRecord(
  userId: string,
  body: CreateLendingBody,
  made: { id: Id; transactionId: Id; now: Date },
): NewLendingRecord {
  return {
    id: made.id,
    userId,
    person: body.person,
    direction: body.direction,
    amount: body.amount,
    currency: CURRENCY,
    date: body.date,
    dueDate: body.dueDate ?? null,
    note: body.note ?? null,
    transactionId: made.transactionId,
    repayments: [],
    settledAt: null,
    idempotencyKey: body.idempotencyKey ?? null,
    createdAt: made.now,
    updatedAt: made.now,
    version: INITIAL_RECORD_VERSION,
  };
}

/** What an edit writes; the repository adds the version bump. */
export type LendingChanges = Partial<
  Pick<
    LendingRecord,
    "person" | "direction" | "amount" | "date" | "dueDate" | "note" | "settledAt" | "repayments"
  >
> & { updatedAt: Date };

/** The record as an edit leaves it, to check before saving (FR-8.11, FR-9.4). */
export function applyEdit(record: LendingRecord, body: UpdateLendingBody): LendingRecord {
  const { version: _version, ...fields } = body;
  return { ...record, ...fields };
}

/** The fields an edit changes, and whether the record is settled after it (FR-8.6, FR-8.10). */
export function buildRecordChanges(
  record: LendingRecord,
  body: UpdateLendingBody,
  now: Date,
): LendingChanges {
  const edited = applyEdit(record, body);
  const { version: _version, ...fields } = body;
  return { ...fields, settledAt: settledAtAfterChange(edited, now), updatedAt: now };
}

/**
 * The transaction a record makes in the Lending category (FR-8.8): an expense when I lend, income
 * when I borrow, on the record's date, with the person as the payee and the record's note.
 */
export function buildRecordTransaction(
  record: Pick<LendingRecord, "userId" | "direction" | "amount" | "date" | "person" | "note">,
  made: { categoryId: CategoryId; now: Date },
): NewTransaction {
  return {
    userId: record.userId,
    type: transactionTypeFor(record.direction, "record"),
    amount: record.amount,
    currency: CURRENCY,
    categoryId: made.categoryId,
    date: record.date,
    payee: record.person,
    note: record.note,
    source: { kind: "lending" },
    deletedAt: null,
    idempotencyKey: null,
    createdAt: made.now,
    updatedAt: made.now,
    version: INITIAL_RECORD_VERSION,
  };
}

/** The record's transaction after an edit (FR-8.10). */
export function recordTransactionChanges(edited: LendingRecord, now: Date): TransactionChanges {
  return {
    type: transactionTypeFor(edited.direction, "record"),
    amount: edited.amount,
    date: edited.date,
    payee: edited.person,
    note: edited.note,
    updatedAt: now,
  };
}

/** Every transaction a record owns: its own and each repayment's (FR-8.14). */
export function transactionIdsOf(record: Pick<LendingRecord, "transactionId" | "repayments">) {
  return [record.transactionId, ...record.repayments.map((r) => r.transactionId)];
}

export function toLendingResponse(record: LendingRecord, today: CalendarDate): LendingResponse {
  return {
    id: record.id,
    person: record.person,
    direction: record.direction,
    amount: record.amount,
    currency: CURRENCY,
    date: record.date,
    dueDate: record.dueDate,
    note: record.note,
    transactionId: record.transactionId,
    totalRepaid: totalRepaid(record),
    remaining: remainingAmount(record),
    status: lendingStatus(record, today),
    settledAt: record.settledAt?.toISOString() ?? null,
    repayments: record.repayments.map(({ id, amount, date, transactionId }) => ({
      id,
      amount,
      date,
      transactionId,
    })),
    version: record.version,
  };
}
