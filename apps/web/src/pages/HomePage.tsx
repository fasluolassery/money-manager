import { DEFAULT_TIMEZONE, todayIn } from "@money-manager/shared";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useHome } from "@/features/home/api.js";
import { BackupReminderCard } from "@/features/home/components/BackupReminderCard.js";
import { BillsDueCard } from "@/features/home/components/BillsDueCard.js";
import { HomeSummaryCard } from "@/features/home/components/HomeSummaryCard.js";
import { OverdueLendingCard } from "@/features/home/components/OverdueLendingCard.js";
import { RecentCard } from "@/features/home/components/RecentCard.js";
import { TopCategoriesCard } from "@/features/home/components/TopCategoriesCard.js";
import { useMe } from "@/features/users/api.js";
import { greeting } from "@/features/users/greeting.js";
import { useOpenAddTransaction } from "@/lib/add-transaction.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

/** Home (UI.md 3.1, FR-12.3). Before the first transaction it's a friendly empty state (UI.md 2.3). */
export default function HomePage() {
  usePageTitle();
  const openAdd = useOpenAddTransaction();
  const { data: home, isPending, error, refetch } = useHome();
  const { data: me } = useMe();
  const showSkeleton = useDelayedLoading(isPending);

  if (home === undefined) {
    if (isPending)
      return showSkeleton ? <Skeleton className="h-48 w-full" aria-label="Loading" /> : null;
    return (
      <ErrorState
        requestId={error instanceof ApiError ? error.requestId : undefined}
        onRetry={() => void refetch()}
      />
    );
  }

  if (home.recent.length === 0) {
    return (
      <EmptyState
        message="Let's track your first expense"
        actionLabel="Add your first expense"
        onAction={openAdd}
      />
    );
  }

  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      {me && <h1 className="text-title text-text">{greeting(me.name)}</h1>}
      <HomeSummaryCard home={home} />
      <TopCategoriesCard categories={home.topCategories} />
      <RecentCard transactions={home.recent} today={today} />
      <BillsDueCard bills={home.billsDue} today={today} />
      <OverdueLendingCard records={home.overdueLending} today={today} />
      <BackupReminderCard show={home.backupReminder} />
    </div>
  );
}
