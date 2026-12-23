import { type CalendarDate, daysBetween, formatListDate, todayIn } from "@money-manager/shared";

/** How long a transaction stays in the Trash before it's deleted for good (FR-9.27). */
export const TRASH_DAYS = 30;

/**
 * "Deleted today · 30 days left" or "Deleted 3 Nov 2026 · 22 days left" (UI.md 3.13), in the
 * user's timezone.
 */
export function trashedLine(deletedAt: string, today: CalendarDate, timezone: string): string {
  const deletedOn = todayIn(timezone, new Date(deletedAt));
  const left = Math.max(0, TRASH_DAYS - daysBetween(deletedOn, today));
  const when = deletedOn === today ? "today" : formatListDate(deletedOn);
  return `Deleted ${when} · ${left === 1 ? "1 day" : `${left} days`} left`;
}
