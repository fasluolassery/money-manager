import { addDays, type BillResponse, type CalendarDate, sumPaise } from "@money-manager/shared";

/** How far ahead Plan's total looks. */
export const DUE_SOON_DAYS = 14;

/** What is still to pay up to 14 days from today, overdue included; paused bills aren't due. */
export function dueSoonTotal(bills: readonly BillResponse[], today: CalendarDate) {
  const last = addDays(today, DUE_SOON_DAYS);
  return sumPaise(
    bills.filter((bill) => !bill.paused && bill.nextDueDate <= last).map((bill) => bill.amount),
  );
}
