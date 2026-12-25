import { DEFAULT_TIMEZONE, type TrashedTransactionResponse, todayIn } from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronLeft } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { EmptyState } from "@/components/EmptyState.js";
import { ErrorState } from "@/components/ErrorState.js";
import { TransactionRow } from "@/components/TransactionRow.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useCategories } from "@/features/categories/api.js";
import {
  useDeletePermanently,
  useRestoreTransaction,
  useTrashPages,
} from "@/features/transactions/api.js";
import { trashedLine } from "@/features/transactions/trash-copy.js";
import { saveErrorMessage, useMe } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { SINGLE_COLUMN_CLASS } from "@/lib/card-list.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

/** Restore and delete for good, each refreshing the lists; a stale action shows Reload. */
function useTrashActions() {
  const queryClient = useQueryClient();
  const restore = useRestoreTransaction();
  const remove = useDeletePermanently();
  const showError = (error: unknown) => {
    if (handleStaleRecord(error, queryClient, queryKeys.transactions.all())) return;
    toast.error(saveErrorMessage(error));
  };
  return {
    restore: (item: TrashedTransactionResponse) =>
      restore.mutate(item, { onSuccess: () => toast.success("Restored"), onError: showError }),
    remove: (item: TrashedTransactionResponse) => remove.mutate(item, { onError: showError }),
  };
}

interface TrashListProps {
  items: TrashedTransactionResponse[];
  onRestore: (item: TrashedTransactionResponse) => void;
  onDelete: (item: TrashedTransactionResponse) => void;
}

function TrashList({ items, onRestore, onDelete }: TrashListProps) {
  const { data: categories } = useCategories();
  const { data: me } = useMe();
  const timezone = me?.timezone ?? DEFAULT_TIMEZONE;
  const today = todayIn(timezone, new Date());
  const byId = new Map(categories?.map((c) => [c.id as string, c]));
  return (
    <ul className="flex flex-col gap-3" aria-label="Trash">
      {items.map((item) => (
        <li key={item.id}>
          <Card className="flex flex-col gap-1 px-4 py-2 md:px-5">
            <TransactionRow
              transaction={item}
              category={byId.get(item.categoryId)}
              dateLabel={trashedLine(item.deletedAt, today, timezone)}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => onRestore(item)}>
                Restore
              </Button>
              <Button type="button" variant="danger-ghost" onClick={() => onDelete(item)}>
                Delete
              </Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/**
 * The Trash (UI.md 3.13, FR-9.26): restore a transaction, or delete it for good after a
 * confirmation. Items go by themselves after 30 days (FR-9.27).
 */
export default function TransactionsTrashPage() {
  usePageTitle("Trash");
  const trash = useTrashPages();
  const actions = useTrashActions();
  const [confirming, setConfirming] = useState<TrashedTransactionResponse | null>(null);
  const showSkeleton = useDelayedLoading(trash.isPending);
  const items = trash.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <div className={`flex flex-col gap-4 ${SINGLE_COLUMN_CLASS}`}>
      <div className="-ml-3 flex items-center gap-1">
        <Button asChild variant="ghost" size="icon">
          <Link to="/transactions" aria-label="Back to Transactions">
            <ChevronLeft aria-hidden className="icon-content" />
          </Link>
        </Button>
        <h1 className="text-title text-text">Trash</h1>
      </div>
      <p className="text-caption text-text-muted">Items are deleted for good after 30 days.</p>
      {trash.isError ? (
        <ErrorState
          requestId={trash.error instanceof ApiError ? trash.error.requestId : undefined}
          onRetry={() => void trash.refetch()}
        />
      ) : trash.data === undefined ? (
        showSkeleton && <Skeleton className="h-48 w-full" aria-label="Loading" />
      ) : items.length === 0 ? (
        <EmptyState message="Trash is empty" />
      ) : (
        <TrashList items={items} onRestore={actions.restore} onDelete={setConfirming} />
      )}
      {trash.hasNextPage && (
        <Button
          type="button"
          variant="ghost"
          busy={trash.isFetchingNextPage}
          onClick={() => void trash.fetchNextPage()}
        >
          Load more
        </Button>
      )}
      <ConfirmDialog
        open={confirming !== null}
        onOpenChange={(open) => {
          if (!open) setConfirming(null);
        }}
        title="Delete permanently?"
        description="This transaction will be gone for good. This can't be undone."
        confirmLabel="Delete permanently"
        onConfirm={() => {
          if (confirming !== null) actions.remove(confirming);
        }}
      />
    </div>
  );
}
