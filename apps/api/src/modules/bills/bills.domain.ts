import {
  addDays,
  addMonths,
  type BillCycleResponse,
  type BillFrequency,
  type BillResponse,
  type BillStatus,
  type CalendarDate,
  type CategoryId,
  type CreateBillBody,
  CURRENCY,
  dayInMonth,
  dayOfMonth,
  type Id,
  INITIAL_RECORD_VERSION,
  monthOf,
  type Paise,
  RULE_MESSAGES,
  type UpdateBillBody,
} from "@money-manager/shared";
import { RuleViolationError } from "../../errors.js";
import type { NewTransaction } from "../transactions/transactions.domain.js";

/** How many months one cycle of each frequency covers (FR-7.2). */
const MONTHS_PER_CYCLE: Record<BillFrequency, number> = { monthly: 1, quarterly: 3 };

/** A bill shows as upcoming from this many days before its due date (FR-7.8). */
export const UPCOMING_DAYS = 3;

/** The schedule a bill keeps: its next due date and the day of the month it falls on. */
export type BillSchedule = { nextDueDate: CalendarDate; dueDay: number };

/**
 * The schedule from a due date set by hand, on creating, editing or resuming a bill: the
 * remembered day of the month becomes that date's day (FR-7.3, FR-7.6).
 */
export function scheduleFrom(dueDate: CalendarDate): BillSchedule {
  return { nextDueDate: dueDate, dueDay: dayOfMonth(dueDate) };
}

/**
 * The due date after `dueDate`: one or three months later on `dueDay`, or on the month's last
 * day when it's shorter (FR-7.4). It moves from the due date, never from the day of payment, so a
 * late payment doesn't shift the schedule (FR-7.5).
 */
export function nextDueDate(
  dueDate: CalendarDate,
  dueDay: number,
  frequency: BillFrequency,
): CalendarDate {
  return dayInMonth(addMonths(monthOf(dueDate), MONTHS_PER_CYCLE[frequency]), dueDay);
}

/**
 * Where a bill stands on `today` in the user's timezone (FR-7.10): paused bills never remind or
 * go overdue (FR-7.16); past the due date is overdue (FR-7.9); from 3 days before up to the due
 * date it's upcoming (FR-7.8); anything later is later.
 */
export function billStatus(
  bill: { paused: boolean; nextDueDate: CalendarDate },
  today: CalendarDate,
): BillStatus {
  if (bill.paused) return "paused";
  if (bill.nextDueDate < today) return "overdue";
  if (addDays(bill.nextDueDate, -UPCOMING_DAYS) <= today) return "upcoming";
  return "later";
}

/**
 * The last due date that shows on Home today: anything due by then is upcoming or overdue
 * (FR-7.8, FR-7.9), unless the bill is paused (FR-7.16).
 */
export function dueThrough(today: CalendarDate): CalendarDate {
  return addDays(today, UPCOMING_DAYS);
}

/** A bill as the service works with it. */
export type Bill = {
  id: Id;
  userId: string;
  name: string;
  amount: Paise;
  categoryId: CategoryId;
  frequency: BillFrequency;
  dueDay: number;
  nextDueDate: CalendarDate;
  paused: boolean;
  note: string | null;
  version: number;
};

/** One closed cycle (FR-7.18). */
export type BillCycle = {
  id: Id;
  dueDate: CalendarDate;
  status: "paid" | "skipped";
  amount: Paise | null;
  transactionId: Id | null;
};

/** A new bill as `POST /bills` stores it (FR-7.1, FR-7.3). */
export type NewBill = Omit<Bill, "id"> & {
  currency: typeof CURRENCY;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** A new bill from the request, with its category already settled (FR-7.1). */
export function buildNewBill(
  userId: string,
  body: CreateBillBody & { categoryId: CategoryId },
  now: Date,
): NewBill {
  return {
    userId,
    name: body.name,
    amount: body.amount,
    currency: CURRENCY,
    categoryId: body.categoryId,
    frequency: body.frequency,
    ...scheduleFrom(body.nextDueDate),
    paused: false,
    note: body.note ?? null,
    idempotencyKey: body.idempotencyKey ?? null,
    createdAt: now,
    updatedAt: now,
    version: INITIAL_RECORD_VERSION,
  };
}

/** What an edit or an action writes; the repository adds the version bump. */
export type BillChanges = Partial<
  Pick<
    Bill,
    "name" | "amount" | "categoryId" | "frequency" | "dueDay" | "nextDueDate" | "note" | "paused"
  >
> & { updatedAt: Date };

/** The fields that change; a new next due date also sets the remembered day (FR-7.6). */
export function buildBillChanges(body: UpdateBillBody, now: Date): BillChanges {
  return {
    ...(body.name !== undefined && { name: body.name }),
    ...(body.amount !== undefined && { amount: body.amount }),
    ...(body.categoryId !== undefined && { categoryId: body.categoryId }),
    ...(body.frequency !== undefined && { frequency: body.frequency }),
    ...(body.nextDueDate !== undefined && scheduleFrom(body.nextDueDate)),
    ...(body.note !== undefined && { note: body.note }),
    updatedAt: now,
  };
}

export function toBillResponse(bill: Bill, today: CalendarDate): BillResponse {
  return {
    id: bill.id,
    name: bill.name,
    amount: bill.amount,
    currency: CURRENCY,
    categoryId: bill.categoryId,
    frequency: bill.frequency,
    dueDay: bill.dueDay,
    nextDueDate: bill.nextDueDate,
    paused: bill.paused,
    note: bill.note,
    status: billStatus(bill, today),
    version: bill.version,
  };
}

export function toBillCycleResponse(cycle: BillCycle): BillCycleResponse {
  return { ...cycle };
}

/** Paying or skipping needs a running bill (FR-7.16); a paused one is refused with `422`. */
export function assertNotPaused(bill: Pick<Bill, "paused">): void {
  if (bill.paused) throw new RuleViolationError(RULE_MESSAGES.billPaused);
}

/**
 * A due date set by hand comes after the last cycle paid or skipped (FR-7.6): each due date closes
 * once, so an earlier one would leave the bill impossible to pay. Undo that cycle to go back.
 */
export function assertDueAfterLastCycle(
  nextDueDate: CalendarDate | undefined,
  last: Pick<BillCycle, "dueDate"> | null,
): void {
  if (nextDueDate !== undefined && last !== null && nextDueDate <= last.dueDate) {
    throw new RuleViolationError(RULE_MESSAGES.billDueDateClosed);
  }
}

/** Only a paused bill can be resumed (FR-7.16). */
export function assertPaused(bill: Pick<Bill, "paused">): void {
  if (!bill.paused) throw new RuleViolationError(RULE_MESSAGES.billNotPaused);
}

/**
 * Closing the current cycle, paid or skipped, moves the next due date on by one cycle from the
 * due date, never from today, so paying late doesn't shift the schedule (FR-7.5, FR-7.14, FR-7.15).
 */
export function closeCycle(
  bill: Pick<Bill, "nextDueDate" | "dueDay" | "frequency">,
  now: Date,
): BillChanges {
  return {
    nextDueDate: nextDueDate(bill.nextDueDate, bill.dueDay, bill.frequency),
    updatedAt: now,
  };
}

/** Undoing the most recent cycle puts the next due date back on that cycle's (FR-7.19). */
export function reopenCycle(cycle: Pick<BillCycle, "dueDate">, now: Date): BillChanges {
  return { nextDueDate: cycle.dueDate, updatedAt: now };
}

/** A closed cycle as `billCycles` stores it (DESIGN 5.3). */
export type NewBillCycle = BillCycle & { userId: string; billId: Id; createdAt: Date };

/** The cycle that paying or skipping closes: the bill's current due date (FR-7.14, FR-7.15). */
export function buildCycle(
  bill: Pick<Bill, "id" | "userId" | "nextDueDate">,
  closed: { id: Id; payment: { amount: Paise; transactionId: Id } | null; now: Date },
): NewBillCycle {
  return {
    id: closed.id,
    userId: bill.userId,
    billId: bill.id,
    dueDate: bill.nextDueDate,
    status: closed.payment === null ? "skipped" : "paid",
    amount: closed.payment?.amount ?? null,
    transactionId: closed.payment?.transactionId ?? null,
    createdAt: closed.now,
  };
}

/**
 * The expense a payment creates (FR-7.13): the amount paid, the bill's category, today's date in
 * the user's timezone and the bill's name as the note. The repository marks it as the bill's.
 */
export function buildBillPayment(
  bill: Pick<Bill, "userId" | "name" | "categoryId">,
  paid: { amount: Paise; today: CalendarDate; now: Date },
): NewTransaction {
  return {
    userId: bill.userId,
    type: "expense",
    amount: paid.amount,
    currency: CURRENCY,
    categoryId: bill.categoryId,
    date: paid.today,
    payee: null,
    note: bill.name,
    source: { kind: "bill" },
    deletedAt: null,
    idempotencyKey: null,
    createdAt: paid.now,
    updatedAt: paid.now,
    version: INITIAL_RECORD_VERSION,
  };
}
