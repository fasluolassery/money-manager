import {
  addDays,
  addMonths,
  type BillFrequency,
  type BillStatus,
  type CalendarDate,
  dayInMonth,
  dayOfMonth,
  monthOf,
} from "@money-manager/shared";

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
