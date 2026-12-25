import {
  type CalendarDate,
  DEFAULT_TIMEZONE,
  formatListDate,
  formatRupees,
  type GoalResponse,
  todayIn,
} from "@money-manager/shared";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { toast } from "sonner";
import { Amount } from "@/components/Amount.js";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { ErrorState } from "@/components/ErrorState.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { ProgressBar } from "@/components/ProgressBar.js";
import { Badge } from "@/components/ui/badge.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useDeleteGoal, useGoal } from "@/features/goals/api.js";
import { ContributionSheet } from "@/features/goals/components/ContributionSheet.js";
import { GoalFormSheet } from "@/features/goals/components/GoalFormSheet.js";
import { overdueLabel, progressLabel, remainingLine } from "@/features/goals/goal-copy.js";
import { saveErrorMessage, useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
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
    <section className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <IconTile icon={goal.icon} colour={goal.colour} size="lg" />
        <h1 className="flex-1 text-heading text-text">{goal.name}</h1>
        {goal.status === "overdue" && goal.deadline !== null && (
          <Badge variant="overdue">{overdueLabel(goal.deadline, today)}</Badge>
        )}
        {done && <Badge variant="upcoming">Completed</Badge>}
      </div>
      <p className="text-body text-text-muted">{`Target ${formatRupees(goal.targetAmount)}${by}`}</p>
      <ProgressBar percent={goal.percent} label={progressLabel(goal)} />
      {!done && <p className="text-caption text-text-muted">{remainingLine(goal, today)}</p>}
      <Button size="lg" onClick={onAdd} disabled={done}>
        Add money
      </Button>
      {done && (
        <p className="text-caption text-text-muted">
          This goal is complete, so it takes no more contributions.
        </p>
      )}
    </section>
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
    const requestId = error instanceof ApiError ? error.requestId : undefined;
    return <ErrorState requestId={requestId} onRetry={() => void refetch()} />;
  }
  if (goal === undefined) {
    return showSkeleton ? <Skeleton className="h-48 w-full" aria-label="Loading" /> : null;
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <Link to="/plan/goals" className="flex items-center gap-1 text-label text-primary">
          <ChevronLeft className="h-4 w-4" aria-hidden />
          Back
        </Link>
        <Button variant="ghost" onClick={() => setEditing(true)}>
          Edit
        </Button>
      </div>
      <GoalSummary goal={goal} today={today} onAdd={() => setContribution(null)} />
      <section className="flex flex-col gap-2" aria-labelledby="contributions">
        <h2 id="contributions" className="text-heading text-text">
          Contributions
        </h2>
        {goal.contributions.length === 0 ? (
          <p className="text-body text-text-muted">Nothing added yet.</p>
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
      </section>
      <Button variant="danger-ghost" onClick={() => setDeleting(true)}>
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
