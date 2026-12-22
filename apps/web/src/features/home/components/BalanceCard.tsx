import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { ErrorState } from "@/components/ErrorState.js";
import { Card } from "@/components/ui/card.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { useHome } from "../api.js";

/**
 * Home's top card (UI.md 3.1): the overall balance, which may be negative and then shows a
 * minus sign in the normal text colour (Spec Rule 14). Tapping it opens Reports (flow 2.7).
 */
export function BalanceCard() {
  const { data, isPending, error, refetch } = useHome();
  const showSkeleton = useDelayedLoading(isPending);

  if (data === undefined && !isPending) {
    return (
      <Card>
        <ErrorState
          requestId={error instanceof ApiError ? error.requestId : undefined}
          onRetry={() => void refetch()}
        />
      </Card>
    );
  }

  return (
    <Link
      to="/reports"
      className="block rounded-[var(--radius-lg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <Card className="flex items-baseline justify-between gap-4 p-4 md:p-5">
        <span className="text-body text-text-muted">Balance</span>
        {data !== undefined ? (
          // The size sits on a wrapper: merged into Amount, `text-heading` would replace its colour.
          <span className="text-heading font-semibold">
            <Amount paise={data.balance} variant="balance" />
          </span>
        ) : (
          showSkeleton && <Skeleton className="h-6 w-28" aria-label="Loading balance" />
        )}
      </Card>
    </Link>
  );
}
