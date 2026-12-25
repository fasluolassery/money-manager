import { DEFAULT_TIMEZONE, todayIn } from "@money-manager/shared";
import { Plus } from "lucide-react";
import { useState } from "react";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { Button } from "@/components/ui/button.js";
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
        label="Direction"
        options={DIRECTION_FILTERS}
        value={filters.direction}
        onChange={(direction) =>
          onChange({ ...filters, direction: direction as LendingFilters["direction"] })
        }
      />
      <SegmentedControl
        label="Show"
        options={STATUS_FILTERS}
        value={filters.status}
        onChange={(status) => onChange({ ...filters, status: status as LendingFilters["status"] })}
      />
    </div>
  );
}

/**
 * Plan → Lending (UI.md 3.5, FR-12.6, FR-8.16): one list of records, filtered by direction and
 * by open (overdue included) or settled. ＋ New opens the record form; the floating button still
 * adds a transaction (Spec Rule 4).
 */
export default function PlanLendingPage() {
  usePageTitle("Lending");
  const [filters, setFilters] = useState<LendingFilters>({ direction: "all", status: "open" });
  const records = useLendingRecords(filters);
  // Only an empty filtered list asks whether there are any records at all.
  const filteredEmpty = records.data?.length === 0;
  const any = useLendingRecords(null, filteredEmpty);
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Filters filters={filters} onChange={setFilters} />
        <Button variant="ghost" className="ml-auto" onClick={() => setAdding(true)}>
          <Plus className="mr-1 h-4 w-4" aria-hidden />
          New
        </Button>
      </div>
      {body}
      <LendingFormSheet record={null} open={adding} onOpenChange={setAdding} />
    </div>
  );
}
