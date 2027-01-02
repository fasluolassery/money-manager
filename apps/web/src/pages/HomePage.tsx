import {
  type CalendarDate,
  DEFAULT_TIMEZONE,
  type HomeResponse,
  todayIn,
} from "@money-manager/shared";
import { SectionButtons } from "@/app/layout/SectionButtons.js";
import { AddButton } from "@/components/AddButton.js";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { PageFrame } from "@/components/PageFrame.js";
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
import { useWideLayout } from "@/lib/use-wide-layout.js";

/**
 * Home's cards: one column in the order of UI.md 3.1, or the two columns of UI.md 3.8. The columns
 * are real groups, not just placed by CSS, so the keyboard follows what the eye sees.
 */
function HomeCards({ home, today }: { home: HomeResponse; today: CalendarDate }) {
  const wide = useWideLayout();
  const summary = <HomeSummaryCard home={home} />;
  const topCategories = <TopCategoriesCard categories={home.topCategories} />;
  const recent = <RecentCard transactions={home.recent} today={today} />;
  const bills = <BillsDueCard bills={home.billsDue} today={today} />;
  const lending = <OverdueLendingCard records={home.overdueLending} today={today} />;
  const backup = <BackupReminderCard show={home.backupReminder} />;
  if (!wide) {
    return (
      <>
        {summary}
        {topCategories}
        {recent}
        {bills}
        {lending}
        {backup}
      </>
    );
  }
  return (
    <div className="grid grid-cols-2 items-start gap-6">
      <div className="flex min-w-0 flex-col gap-6">
        {summary}
        {topCategories}
        {lending}
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        {bills}
        {recent}
        {backup}
      </div>
    </div>
  );
}

/** Home's figures. Before the first transaction it's a friendly empty state (UI.md 2.3). */
function HomeContent({ timezone }: { timezone: string }) {
  const openAdd = useOpenAddTransaction();
  const { data: home, isPending, error, refetch } = useHome();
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
  return <HomeCards home={home} today={todayIn(timezone, new Date())} />;
}

/** Home (UI.md 3.1, FR-12.3). Its buttons to the other sections stay while its figures load. */
export default function HomePage() {
  usePageTitle();
  const { data: me } = useMe();
  return (
    <PageFrame
      title={me && greeting(me.name)}
      back="never"
      corner={<SectionButtons />}
      actions={<AddButton size="wide" />}
    >
      <HomeContent timezone={me?.timezone ?? DEFAULT_TIMEZONE} />
    </PageFrame>
  );
}
