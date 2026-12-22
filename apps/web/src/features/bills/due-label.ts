import { type CalendarDate, daysBetween } from "@money-manager/shared";

const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

/**
 * How a due date reads next to today (UI.md 9.2, 9.3): "Today", "Tomorrow", "in 2 days", or
 * "3 days overdue", which always says "overdue" so colour is never the only signal (UI.md 8).
 */
export function dueLabel(nextDueDate: CalendarDate, today: CalendarDate): string {
  const until = daysBetween(today, nextDueDate);
  if (until === 0) return "Today";
  if (until === 1) return "Tomorrow";
  if (until > 1) return `in ${days(until)}`;
  return `${days(-until)} overdue`;
}
