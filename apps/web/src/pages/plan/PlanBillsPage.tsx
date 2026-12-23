import { DEFAULT_TIMEZONE, todayIn } from "@money-manager/shared";
import { Plus } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useBills } from "@/features/bills/api.js";
import { BillCard } from "@/features/bills/components/BillCard.js";
import { BillFormSheet } from "@/features/bills/components/BillFormSheet.js";
import { useCategories } from "@/features/categories/api.js";
import { useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

/**
 * Plan → Bills (UI.md 3.5, FR-12.6): every bill, next due first, with overdue, upcoming and
 * paused in words. ＋ New opens the bill form; the floating button still adds a transaction.
 */
export default function PlanBillsPage() {
  usePageTitle("Bills");
  const bills = useBills();
  const { data: categories } = useCategories();
  const { data: me } = useMe();
  const [adding, setAdding] = useState(false);
  const showSkeleton = useDelayedLoading(bills.isPending);
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());
  const emojiOf = new Map(categories?.map((c) => [c.id as string, c.emoji]));

  let body: React.ReactNode;
  if (bills.isError) {
    body = (
      <ErrorState
        requestId={bills.error instanceof ApiError ? bills.error.requestId : undefined}
        onRetry={() => void bills.refetch()}
      />
    );
  } else if (bills.data === undefined) {
    body = showSkeleton ? <Skeleton className="h-32 w-full" aria-label="Loading" /> : null;
  } else if (bills.data.length === 0) {
    body = (
      <EmptyState
        message="No bills yet. Add one and we'll remind you before it's due."
        actionLabel="New bill"
        onAction={() => setAdding(true)}
      />
    );
  } else {
    body = (
      <Card className="px-4 py-1 md:px-5">
        <ul className="flex flex-col divide-y divide-border" aria-label="Bills">
          {bills.data.map((bill) => (
            <li key={bill.id}>
              <BillCard bill={bill} emoji={emojiOf.get(bill.categoryId)} today={today} />
            </li>
          ))}
        </ul>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <BillFormSheet bill={null} open={adding} onOpenChange={setAdding} />
      <div className="flex justify-end">
        <Button onClick={() => setAdding(true)} variant="ghost" aria-label="New bill">
          <Plus aria-hidden className="mr-1 h-4 w-4" />
          New
        </Button>
      </div>
      {body}
    </div>
  );
}
