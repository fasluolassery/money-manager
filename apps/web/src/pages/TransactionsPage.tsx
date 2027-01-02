import {
  addDays,
  type CalendarDate,
  DEFAULT_TIMEZONE,
  type TransactionResponse,
  todayIn,
} from "@money-manager/shared";
import { Trash2 } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { Link } from "react-router";
import { AddButton } from "@/components/AddButton.js";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { PageFrame } from "@/components/PageFrame.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useTransactionPages } from "@/features/transactions/api.js";
import { SearchButton } from "@/features/transactions/components/SearchButton.js";
import { TransactionDayList } from "@/features/transactions/components/TransactionDayList.js";
import { TransactionSheet } from "@/features/transactions/components/TransactionSheet.js";
import { TransactionTable } from "@/features/transactions/components/TransactionTable.js";
import {
  firstScreen,
  groupByDay,
  type TransactionDay,
  type TransactionDaysProps,
} from "@/features/transactions/group-by-day.js";
import { useDeleteTransaction } from "@/features/transactions/use-delete-transaction.js";
import { useTransactionFilters } from "@/features/transactions/use-transaction-filters.js";
import { useMe } from "@/features/users/api.js";
import { useOpenAddTransaction } from "@/lib/add-transaction.js";
import { ApiError } from "@/lib/api-client.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { useLoadMore } from "@/lib/use-load-more.js";
import { usePageTitle } from "@/lib/use-page-title.js";
import { useWideLayout } from "@/lib/use-wide-layout.js";

function TrashLink() {
  return (
    <Button asChild variant="ghost" size="icon" className="bg-surface">
      <Link to="/transactions/trash" aria-label="Trash">
        <Trash2 aria-hidden className="icon-content" />
      </Link>
    </Button>
  );
}

/** What an empty list says: nothing at all yet, or nothing that matches the filters (UI.md 9). */
function EmptyList({ filtered, onClear }: { filtered: boolean; onClear: () => void }) {
  const openAdd = useOpenAddTransaction();
  return filtered ? (
    <EmptyState
      message="No matches. Try a different search."
      actionLabel="Clear filters"
      onAction={onClear}
    />
  ) : (
    <EmptyState
      message="Nothing here yet. Your expenses will show up here."
      actionLabel="Add your first expense"
      onAction={openAdd}
    />
  );
}

interface LoadedTransactionsProps {
  days: TransactionDay[];
  pages: ReturnType<typeof useTransactionPages>;
  today: CalendarDate;
  onOpen: TransactionDaysProps["onOpen"];
  onDelete: TransactionDaysProps["onDelete"];
}

/**
 * The list and its next page. The first screen is drawn on its own and the rest right after: a
 * phone takes half a second to draw a whole page of rows (DESIGN 8.10). Until then the list is
 * short, so reaching its end doesn't load more.
 */
function LoadedTransactions({ days, pages, today, ...actions }: LoadedTransactionsProps) {
  const drawn = useDeferredValue(days, firstScreen(days));
  const TransactionDays = useWideLayout() ? TransactionTable : TransactionDayList;
  const canLoadMore = pages.hasNextPage && !pages.isFetchingNextPage && drawn === days;
  const sentinel = useLoadMore(() => void pages.fetchNextPage(), canLoadMore);
  return (
    <>
      <TransactionDays days={drawn} today={today} yesterday={addDays(today, -1)} {...actions} />
      <div ref={sentinel} className="flex justify-center">
        {pages.hasNextPage && (
          <Button
            type="button"
            variant="ghost"
            busy={pages.isFetchingNextPage}
            onClick={() => void pages.fetchNextPage()}
          >
            Load more
          </Button>
        )}
      </div>
    </>
  );
}

/**
 * History: every transaction, a card per day with its spending, loading more as it scrolls
 * (FR-12.4, UI.md 3.3), as a table in the wide layout (UI.md 3.8). Search and filters are kept in
 * the URL (FR-5.10). A row opens its own page, read-only for bills and lending.
 */
export default function TransactionsPage() {
  usePageTitle("History");
  const filterState = useTransactionFilters();
  const pages = useTransactionPages(filterState.filters);
  const { data: me } = useMe();
  const [open, setOpen] = useState<TransactionResponse | null>(null);
  // Here and not in a row, which is gone by the time Undo is pressed.
  const deleteTransaction = useDeleteTransaction();
  const showSkeleton = useDelayedLoading(pages.isPending);
  const days = useMemo(
    () => groupByDay(pages.data?.pages.flatMap((page) => page.items) ?? []),
    [pages.data],
  );
  const today = todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date());

  let body: React.ReactNode;
  if (pages.isError) {
    body = (
      <ErrorState
        requestId={pages.error instanceof ApiError ? pages.error.requestId : undefined}
        onRetry={() => void pages.refetch()}
      />
    );
  } else if (pages.data === undefined) {
    body = showSkeleton && <Skeleton className="h-64 w-full" aria-label="Loading" />;
  } else if (days.length === 0) {
    body = <EmptyList filtered={filterState.active} onClear={filterState.clear} />;
  } else {
    body = (
      <LoadedTransactions
        days={days}
        pages={pages}
        today={today}
        onOpen={setOpen}
        onDelete={deleteTransaction}
      />
    );
  }

  return (
    <PageFrame
      title="History"
      corner={<TrashLink />}
      actions={
        <>
          <SearchButton state={filterState} today={today} />
          <AddButton size="round" />
        </>
      }
    >
      {body}
      <TransactionSheet transaction={open} onClose={() => setOpen(null)} />
    </PageFrame>
  );
}
