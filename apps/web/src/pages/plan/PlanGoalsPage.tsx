import { DEFAULT_TIMEZONE, todayIn } from "@money-manager/shared";
import { Plus } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useGoals } from "@/features/goals/api.js";
import { GoalCard } from "@/features/goals/components/GoalCard.js";
import { GoalFormSheet } from "@/features/goals/components/GoalFormSheet.js";
import { useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { CARD_LIST_CLASS } from "@/lib/card-list.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

/**
 * Plan → Goals (UI.md 3.5, FR-12.6): active goals first, then the Completed list, where finished
 * goals stay visible (FR-6.7). ＋ New opens the goal form; the floating button still adds a
 * transaction (Spec Rule 4).
 */
export default function PlanGoalsPage() {
  usePageTitle("Goals");
  const active = useGoals("active");
  const completed = useGoals("completed");
  const { data: me } = useMe();
  const [adding, setAdding] = useState(false);
  const showSkeleton = useDelayedLoading(active.isPending || completed.isPending);
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());
  const error = active.error ?? completed.error;

  let body: React.ReactNode;
  if (error) {
    body = (
      <ErrorState
        requestId={error instanceof ApiError ? error.requestId : undefined}
        onRetry={() => void Promise.all([active.refetch(), completed.refetch()])}
      />
    );
  } else if (active.data === undefined || completed.data === undefined) {
    body = showSkeleton ? <Skeleton className="h-32 w-full" aria-label="Loading" /> : null;
  } else if (active.data.length + completed.data.length === 0) {
    body = (
      <EmptyState
        message="Saving for something? Add a goal to track it."
        actionLabel="New goal"
        onAction={() => setAdding(true)}
      />
    );
  } else {
    body = (
      <>
        <ul className={CARD_LIST_CLASS} aria-label="Active goals">
          {active.data.map((goal) => (
            <li key={goal.id}>
              <GoalCard goal={goal} today={today} />
            </li>
          ))}
        </ul>
        {completed.data.length > 0 && (
          <section className="flex flex-col gap-2" aria-labelledby="completed-goals">
            <h2 id="completed-goals" className="text-heading text-text">
              Completed
            </h2>
            <ul className={CARD_LIST_CLASS}>
              {completed.data.map((goal) => (
                <li key={goal.id}>
                  <GoalCard goal={goal} today={today} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button variant="ghost" onClick={() => setAdding(true)}>
          <Plus className="mr-1 h-4 w-4" aria-hidden />
          New
        </Button>
      </div>
      {body}
      <GoalFormSheet goal={null} open={adding} onOpenChange={setAdding} />
    </div>
  );
}
