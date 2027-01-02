import {
  type CalendarDate,
  DEFAULT_TIMEZONE,
  formatMonthName,
  type HomeResponse,
  todayIn,
} from "@money-manager/shared";
import { useState } from "react";
import { SectionButtons } from "@/app/layout/SectionButtons.js";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { PageFrame } from "@/components/PageFrame.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useHome } from "@/features/home/api.js";
import { BackupReminderCard } from "@/features/home/components/BackupReminderCard.js";
import { BillsDueCard } from "@/features/home/components/BillsDueCard.js";
import { HomeActions } from "@/features/home/components/HomeActions.js";
import { InHandCard } from "@/features/home/components/InHandCard.js";
import { LatestCard } from "@/features/home/components/LatestCard.js";
import { OverdueLendingCard } from "@/features/home/components/OverdueLendingCard.js";
import { PeriodCard } from "@/features/home/components/PeriodCard.js";
import { SpendingCard } from "@/features/home/components/SpendingCard.js";
import { PERIOD_NAMES, type PeriodKey } from "@/features/home/periods.js";
import { useMe } from "@/features/users/api.js";
import { greeting } from "@/features/users/greeting.js";
import { useOpenAddTransaction } from "@/lib/add-transaction.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";
import { useWideLayout } from "@/lib/use-wide-layout.js";

const NOTHING_YET: Record<PeriodKey, string> = {
  month: "Nothing this month yet.",
  week: "Nothing this week yet.",
  day: "Nothing today yet.",
};

interface PeriodChoice {
  period: PeriodKey;
  onPeriodChange: (period: PeriodKey) => void;
  onCardOutOfView: (outOfView: boolean) => void;
}

/**
 * Home's cards: one column in the order of UI.md 3.1, or the two columns of UI.md 3.8. The columns
 * are real groups, not just placed by CSS, so the keyboard follows what the eye sees.
 */
function HomeCards(props: PeriodChoice & { home: HomeResponse; today: CalendarDate }) {
  const { home, today, period, onPeriodChange, onCardOutOfView } = props;
  const wide = useWideLayout();
  const chosen = home.periods[period];
  const name = period === "month" ? formatMonthName(home.month) : PERIOD_NAMES[period];
  const spending = (
    <>
      <PeriodCard
        home={home}
        period={period}
        onChange={onPeriodChange}
        onOutOfView={onCardOutOfView}
      />
      <InHandCard home={home} />
    </>
  );
  const due = (
    <>
      <BillsDueCard bills={home.billsDue} today={today} />
      <OverdueLendingCard records={home.overdueLending} today={today} />
    </>
  );
  const where = <SpendingCard period={chosen} name={name} />;
  const latest = (
    <LatestCard transactions={chosen.recent} emptyText={NOTHING_YET[period]} today={today} />
  );
  const backup = <BackupReminderCard show={home.backupReminder} />;
  if (!wide) {
    return (
      <>
        {spending}
        {due}
        {where}
        {latest}
        {backup}
      </>
    );
  }
  return (
    <div className="grid grid-cols-2 items-start gap-6">
      <div className="flex min-w-0 flex-col gap-6">
        {spending}
        {where}
      </div>
      <div className="flex min-w-0 flex-col gap-6">
        {due}
        {latest}
        {backup}
      </div>
    </div>
  );
}

/** The shape of the first two cards (UI.md 5.1). */
function HomeSkeleton() {
  return (
    <>
      <Skeleton className="h-56 w-full" aria-label="Loading" />
      <Skeleton className="h-20 w-full" />
    </>
  );
}

/** Home's figures. Before the first transaction it's a friendly empty state (UI.md 2.3). */
function HomeContent({ timezone, ...choice }: PeriodChoice & { timezone: string }) {
  const openAdd = useOpenAddTransaction();
  const { data: home, isPending, error, refetch } = useHome();
  const showSkeleton = useDelayedLoading(isPending);

  if (home === undefined) {
    if (isPending) return showSkeleton ? <HomeSkeleton /> : null;
    return (
      <ErrorState
        requestId={error instanceof ApiError ? error.requestId : undefined}
        onRetry={() => void refetch()}
      />
    );
  }
  if (!home.hasTransactions) {
    return (
      <EmptyState
        message="Let's track your first expense"
        actionLabel="Add your first expense"
        onAction={openAdd}
      />
    );
  }
  return <HomeCards home={home} today={todayIn(timezone, new Date())} {...choice} />;
}

/** Home (UI.md 3.1, FR-12.3). Its buttons to the other sections stay while its figures load. */
export default function HomePage() {
  usePageTitle();
  const { data: me } = useMe();
  const [period, setPeriod] = useState<PeriodKey>("month");
  const [cardOutOfView, setCardOutOfView] = useState(false);
  return (
    <PageFrame
      title={me && greeting(me.name)}
      back="never"
      corner={<SectionButtons />}
      actions={<HomeActions period={period} showAmount={cardOutOfView} />}
    >
      <HomeContent
        timezone={me?.timezone ?? DEFAULT_TIMEZONE}
        period={period}
        onPeriodChange={setPeriod}
        onCardOutOfView={setCardOutOfView}
      />
    </PageFrame>
  );
}
