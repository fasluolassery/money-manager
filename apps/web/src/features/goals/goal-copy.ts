import {
  type CalendarDate,
  daysBetween,
  formatRupees,
  type GoalResponse,
} from "@money-manager/shared";

const days = (count: number) => (count === 1 ? "1 day" : `${count} days`);

/** "₹14,000 of ₹20,000" next to the progress bar (UI.md 3.5). */
export function progressLabel(goal: Pick<GoalResponse, "saved" | "targetAmount">): string {
  return `${formatRupees(goal.saved)} of ${formatRupees(goal.targetAmount)}`;
}

/**
 * The line under the bar (FR-6.6, UI.md 3.5): "₹6,000 to go · 45 days left", "₹6,000 to go · last
 * day today", or just what's left with no deadline. Overdue goals show a badge instead of the days.
 */
export function remainingLine(
  goal: Pick<GoalResponse, "remaining" | "deadline" | "status">,
  today: CalendarDate,
): string {
  const toGo = `${formatRupees(goal.remaining)} to go`;
  if (goal.deadline === null || goal.status === "overdue") return toGo;
  const left = daysBetween(today, goal.deadline);
  return left === 0 ? `${toGo} · last day today` : `${toGo} · ${days(left)} left`;
}

/** "3 days overdue" for a goal past its deadline (UI.md 9.3). */
export function overdueLabel(deadline: CalendarDate, today: CalendarDate): string {
  return `${days(daysBetween(deadline, today))} overdue`;
}
