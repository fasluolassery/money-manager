import {
  type CalendarDate,
  DEFAULT_TIMEZONE,
  formatListDate,
  formatRupees,
  type GoalResponse,
  todayIn,
} from "@money-manager/shared";
import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Amount } from "@/components/Amount.js";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { DetailHeader } from "@/components/DetailHeader.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { ProgressBar } from "@/components/ProgressBar.js";
import { RecordError } from "@/components/RecordError.js";
import { SectionCard } from "@/components/SectionCard.js";
import { Badge } from "@/components/ui/badge.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useDeleteGoal, useGoal } from "@/features/goals/api.js";
import { ContributionSheet } from "@/features/goals/components/ContributionSheet.js";
import { GoalFormSheet } from "@/features/goals/components/GoalFormSheet.js";
import { overdueLabel, remainingLine } from "@/features/goals/goal-copy.js";
import { saveErrorMessage, useMe } from "@/features/users/api.js";
import { SINGLE_COLUMN_CLASS } from "@/lib/card-list.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

type Contribution = GoalResponse["contributions"][number];

function DeleteGoalDialog({
  goal,
  open,
  onOpenChange,
}: {
  goal: GoalResponse;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const remove = useDeleteGoal();
  const navigate = useNavigate();
  const count = goal.contributions.length;
  const contributions = count === 1 ? "Its 1 contribution" : `Its ${count} contributions`;
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Delete ${goal.name}?`}
      description={`${count === 0 ? "It" : contributions} will be deleted too. This can't be undone.`}
      confirmLabel="Delete goal"
      onConfirm={() =>
        remove.mutate(goal, {
          onSuccess: () => void navigate("/plan/goals"),
          onError: (error) => toast.error(saveErrorMessage(error)),
        })
      }
    />
  );
}

/** The goal's figures and its main action (UI.md 3.6, FR-6.6, FR-6.7, FR-6.8). */
function GoalSummary({
  goal,
  today,
  onAdd,
}: {
  goal: GoalResponse;
  today: CalendarDate;
  onAdd: () => void;
}) {
  const done = goal.status === "completed";
  const by = goal.deadline === null ? "" : ` · by ${formatListDate(goal.deadline)}`;
  return (
    <Card className="flex flex-col gap-4 p-4 md:p-5">
      <div className="flex items-center gap-3">
        <IconTile icon={goal.icon} colour={goal.colour} size="lg" />
        <h1 className="flex-1 text-heading text-text">{goal.name}</h1>
        {goal.status === "overdue" && goal.deadline !== null && (
          <Badge variant="overdue">{overdueLabel(goal.deadline, today)}</Badge>
        )}
        {done && <Badge variant="upcoming">Completed</Badge>}
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-title">
          <Amount paise={goal.saved} variant="total" />
        </span>
        <p className="text-body text-text-muted">{`Target ${formatRupees(goal.targetAmount)}${by}`}</p>
      </div>
      <ProgressBar
        percent={goal.percent}
        label={`${goal.percent}%`}
        detail={done ? undefined : remainingLine(goal, today)}
      />
      <Button size="lg" onClick={onAdd} disabled={done}>
        Add money
      </Button>
      {done && (
        <p className="text-caption text-text-muted">
          This goal is complete, so it takes no more contributions.
        </p>
      )}
    </Card>
  );
}

/**
 * A goal's detail (UI.md 3.6, 2.6): its progress, Add money, its contributions (tap one to fix or
 * delete it), Edit, and Delete goal with a ConfirmDialog (FR-6.12).
 */
export default function PlanGoalDetailPage() {
  const { id = "" } = useParams();
  const { data: goal, isPending, error, refetch } = useGoal(id);
  const { data: me } = useMe();
  usePageTitle(goal?.name ?? "Goal");
  const showSkeleton = useDelayedLoading(isPending);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [contribution, setContribution] = useState<Contribution | null | undefined>(undefined);
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());

  if (error) {
    return (
      <RecordError
        error={error}
        onRetry={() => void refetch()}
        record="goal"
        back={{ to: "/plan/goals", label: "Back to Goals" }}
      />
    );
  }
  if (goal === undefined) {
    return showSkeleton ? <Skeleton className="h-48 w-full" aria-label="Loading" /> : null;
  }

  return (
    <div className={`flex flex-col gap-6 ${SINGLE_COLUMN_CLASS}`}>
      <DetailHeader backTo="/plan/goals" onEdit={() => setEditing(true)} />
      <GoalSummary goal={goal} today={today} onAdd={() => setContribution(null)} />
      <SectionCard title="Contributions">
        {goal.contributions.length === 0 ? (
          <p className="pb-2 text-body text-text-muted">Nothing added yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {[...goal.contributions].reverse().map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="flex min-h-11 w-full items-center justify-between py-2 text-left"
                  onClick={() => setContribution(c)}
                  aria-label={`Edit contribution of ${formatRupees(c.amount)} on ${formatListDate(c.date)}`}
                >
                  <span className="text-body text-text">{formatListDate(c.date)}</span>
                  <Amount paise={c.amount} variant="expense" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
      <Button variant="danger-ghost" className="self-end" onClick={() => setDeleting(true)}>
        Delete goal
      </Button>
      <GoalFormSheet goal={goal} open={editing} onOpenChange={setEditing} />
      <ContributionSheet
        goal={goal}
        contribution={contribution}
        onClose={() => setContribution(undefined)}
      />
      <DeleteGoalDialog goal={goal} open={deleting} onOpenChange={setDeleting} />
    </div>
  );
}
