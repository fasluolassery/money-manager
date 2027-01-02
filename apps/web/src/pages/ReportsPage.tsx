import type { ReportsSummaryResponse } from "@money-manager/shared";
import { lazy, Suspense, useEffect, useId } from "react";
import { AddButton } from "@/components/AddButton.js";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { PageFrame } from "@/components/PageFrame.js";
import { SectionCard } from "@/components/SectionCard.js";
import { Card } from "@/components/ui/card.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { Switch } from "@/components/ui/switch.js";
import {
  useReportsComparison,
  useReportsSummary,
  useReportsTrend,
} from "@/features/reports/api.js";
import { CategoryBreakdown } from "@/features/reports/components/CategoryBreakdown.js";
import { MonthPicker, monthLabel } from "@/features/reports/components/MonthPicker.js";
import { SummaryTotals } from "@/features/reports/components/SummaryTotals.js";
import { useReportParams } from "@/features/reports/use-report-params.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

// Recharts loads with the charts, after the numbers (DESIGN 8.10).
const SpendingPie = lazy(async () => ({
  default: (await import("@/features/reports/components/SpendingPie.js")).SpendingPie,
}));
const TrendBars = lazy(async () => ({
  default: (await import("@/features/reports/components/TrendBars.js")).TrendBars,
}));

const chartFallback = <Skeleton className="h-48 w-full" aria-label="Loading chart" />;

function LendingToggle({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-label text-text">
        Lending
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function MonthSections({ summary }: { summary: ReportsSummaryResponse }) {
  const { month, includeLending } = useReportParams();
  const comparison = useReportsComparison(month, includeLending);
  const spentNothing = summary.categories.length === 0;
  return (
    <>
      <SummaryTotals summary={summary} />
      {spentNothing ? (
        <EmptyState message={`No spending in ${monthLabel(month)}.`} />
      ) : (
        <>
          <Card className="p-4 md:p-5">
            <Suspense fallback={chartFallback}>
              <SpendingPie summary={summary} />
            </Suspense>
          </Card>
          <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1">
            <CategoryBreakdown summary={summary} comparison={comparison.data} />
          </div>
        </>
      )}
    </>
  );
}

function TrendSection() {
  const { includeLending } = useReportParams();
  const trend = useReportsTrend(includeLending);
  const months = trend.data?.months ?? [];
  if (months.length > 0 && months.every((m) => m.spent === 0)) return null;
  return (
    <SectionCard title="Last 6 months">
      {trend.data ? (
        <Suspense fallback={chartFallback}>
          <TrendBars months={months} />
        </Suspense>
      ) : (
        chartFallback
      )}
    </SectionCard>
  );
}

/** Reports (UI.md 3.4): where the money went, by month (Spec Rules 5, 8 and 12). */
export default function ReportsPage() {
  usePageTitle("Reports");
  const { month, thisMonth, includeLending, setMonth, setIncludeLending } = useReportParams();
  const summary = useReportsSummary(month, includeLending);
  const showSkeleton = useDelayedLoading(summary.isPending);
  const outOfRange = summary.error instanceof ApiError && summary.error.code === "VALIDATION_ERROR";

  // A month the picker can't show (an old link, say) falls back to this month (FR-5.13).
  useEffect(() => {
    if (outOfRange && month !== thisMonth) setMonth(thisMonth);
  }, [outOfRange, month, thisMonth, setMonth]);

  return (
    <PageFrame
      title="Reports"
      actions={<AddButton size="wide" />}
      corner={
        <div className="flex min-w-0 max-w-full grow flex-wrap items-center justify-between gap-x-4 md:grow-0 md:gap-x-6">
          {summary.data && (
            <MonthPicker
              month={month}
              firstMonth={summary.data.firstMonth}
              lastMonth={summary.data.lastMonth}
              onChange={setMonth}
            />
          )}
          <LendingToggle checked={includeLending} onChange={setIncludeLending} />
        </div>
      }
    >
      {/* Wide: the list fills the right column, a little wider so category names fit. The last row
          stretches, so a long list opens no gaps. */}
      <div className="grid grid-cols-1 gap-4 md:gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,4fr)] lg:grid-rows-[auto_auto_1fr] lg:items-start">
        {summary.data ? (
          <MonthSections summary={summary.data} />
        ) : summary.isPending ? (
          showSkeleton && <Skeleton className="h-64 w-full" aria-label="Loading" />
        ) : (
          <ErrorState
            requestId={summary.error instanceof ApiError ? summary.error.requestId : undefined}
            onRetry={() => void summary.refetch()}
          />
        )}
        <TrendSection />
      </div>
    </PageFrame>
  );
}
