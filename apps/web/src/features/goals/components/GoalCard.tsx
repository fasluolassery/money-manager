import type { CalendarDate, GoalResponse } from "@money-manager/shared";
import { Link } from "react-router";
import { IconTile } from "@/components/icon-tile/index.js";
import { ProgressBar } from "@/components/ProgressBar.js";
import { Badge } from "@/components/ui/badge.js";
import { Card } from "@/components/ui/card.js";
import { CARD_LINK_CLASS } from "@/lib/card-list.js";
import { overdueLabel, progressLabel, remainingLine } from "../goal-copy.js";

interface GoalCardProps {
  goal: GoalResponse;
  today: CalendarDate;
}

/**
 * One goal in the Goals tab (UI.md 3.5): icon and name, a progress bar with "₹14,000 of ₹20,000",
 * and what's left with the time left, or an overdue badge (FR-6.6, FR-6.7). Opens its detail.
 */
export function GoalCard({ goal, today }: GoalCardProps) {
  const done = goal.status === "completed";
  return (
    <Link to={`/plan/goals/${goal.id}`} className={CARD_LINK_CLASS}>
      <Card className="flex h-full flex-col justify-between gap-4 p-4 md:p-5">
        <div className="flex items-center gap-3">
          <IconTile icon={goal.icon} colour={goal.colour} />
          <span className="flex-1 truncate text-heading text-text">{goal.name}</span>
          {goal.status === "overdue" && goal.deadline !== null && (
            <Badge variant="overdue">{overdueLabel(goal.deadline, today)}</Badge>
          )}
        </div>
        <ProgressBar
          percent={goal.percent}
          label={progressLabel(goal)}
          detail={done ? undefined : remainingLine(goal, today)}
        />
      </Card>
    </Link>
  );
}
