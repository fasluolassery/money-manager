import { DEFAULT_TIMEZONE, sumPaise, todayIn } from "@money-manager/shared";
import { useState } from "react";
import { PlanLayout } from "@/app/layout/PlanLayout.js";
import { TotalCard } from "@/components/BigAmount.js";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { type LendingFilters, useLendingRecords } from "@/features/lending/api.js";
import { LendingCard } from "@/features/lending/components/LendingCard.js";
import { LendingFormSheet } from "@/features/lending/components/LendingFormSheet.js";
import { useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { CARD_LIST_CLASS } from "@/lib/card-list.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

const DIRECTION_FILTERS = [
  { value: "all", label: "All" },
  { value: "lent", label: "Lent" },
  { value: "borrowed", label: "Borrowed" },
];
const STATUS_FILTERS = [
  { value: "open", label: "Open" },
  { value: "settled", label: "Settled" },
];

/** Direction and open or settled, the list's two filters (FR-8.16, UI.md 3.5). */
function Filters({
  filters,
  onChange,
}: {
  filters: LendingFilters;
  onChange: (filters: LendingFilters) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <SegmentedControl
        hideLabel
        className="grow md:grow-0"
        label="Direction"
        options={DIRECTION_FILTERS}
        value={filters.direction}
        onChange={(direction) =>
          onChange({ ...filters, direction: direction as LendingFilters["direction"] })
        }
      />
      <SegmentedControl
        hideLabel
        className="grow md:grow-0"
        label="Show"
        options={STATUS_FILTERS}
        value={filters.status}
        onChange={(status) => onChange({ ...filters, status: status as LendingFilters["status"] })}
      />
    </div>
  );
}

/**
 * What others still owe me or, for Borrowed, what I still owe. It follows the direction only:
 * settled records have nothing left.
 */
function OpenTotal({ direction }: { direction: LendingFilters["direction"] }) {
  const { data } = useLendingRecords({ direction: "all", status: "open" });
  if (data === undefined) return null;
  const counted = direction === "borrowed" ? "borrowed" : "lent";
  const left = data.filter((record) => record.direction === counted);
  return (
    <TotalCard
      label={counted === "borrowed" ? "You still owe" : "Coming back to you"}
      paise={sumPaise(left.map((record) => record.remaining))}
    />
  );
}

/**
 * Plan → Lending (UI.md 3.5, FR-12.6, FR-8.16): one list of records, filtered by direction and
 * by open (overdue included) or settled. ＋ New opens the record form; Add still
 * adds a transaction (Spec Rule 4).
 */
export default function PlanLendingPage() {
  usePageTitle("Lending");
  const [filters, setFilters] = useState<LendingFilters>({ direction: "all", status: "open" });
  const records = useLendingRecords(filters);
  // Only an empty filtered list asks whether there are any records at all.
  const filteredEmpty = records.data?.length === 0;
  const any = useLendingRecords(null, filteredEmpty);
  // Until that answer is in, an empty open list is taken as none, so no ₹0 flashes by.
  const noneYet =
    any.data?.length === 0 ||
    (filteredEmpty && any.data === undefined && filters.status === "open");
  const { data: me } = useMe();
  const [adding, setAdding] = useState(false);
  const showSkeleton = useDelayedLoading(records.isPending);
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());

  let body: React.ReactNode;
  if (records.error) {
    body = (
      <ErrorState
        requestId={records.error instanceof ApiError ? records.error.requestId : undefined}
        onRetry={() => void records.refetch()}
      />
    );
  } else if (records.data === undefined) {
    body = showSkeleton ? <Skeleton className="h-32 w-full" aria-label="Loading" /> : null;
  } else if (filteredEmpty && any.data?.length === 0) {
    body = (
      <EmptyState
        message="No lending yet. Lent or borrowed money? Keep track here."
        actionLabel="New lending record"
        onAction={() => setAdding(true)}
      />
    );
  } else if (filteredEmpty) {
    body = <p className="text-body text-text-muted">No records match these filters.</p>;
  } else {
    body = (
      <ul className={CARD_LIST_CLASS} aria-label="Lending records">
        {records.data.map((record) => (
          <li key={record.id}>
            <LendingCard record={record} today={today} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <PlanLayout onNew={() => setAdding(true)}>
      {!noneYet && <OpenTotal direction={filters.direction} />}
      <Filters filters={filters} onChange={setFilters} />
      {body}
      <LendingFormSheet record={null} open={adding} onOpenChange={setAdding} />
    </PlanLayout>
  );
}
