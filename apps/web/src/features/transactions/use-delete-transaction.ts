import type { TransactionResponse } from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { saveErrorMessage } from "@/features/users/api.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useMoveToTrash, useRestoreTransaction } from "./api.js";

/** Toasts last 6 seconds when they carry an action (UI.md 7.2). */
const ACTION_TOAST_MS = 6000;

/**
 * Moves a transaction to the Trash and toasts "Moved to Trash" with Undo, which restores it
 * (UI.md 2.2, 7.1, FR-9.25). A stale delete shows Reload (DESIGN 4.7).
 */
export function useDeleteTransaction() {
  const queryClient = useQueryClient();
  const moveToTrash = useMoveToTrash();
  const restore = useRestoreTransaction();

  function showError(error: unknown) {
    if (handleStaleRecord(error, queryClient, queryKeys.transactions.all())) return;
    toast.error(saveErrorMessage(error));
  }

  function undo(trashed: Pick<TransactionResponse, "id" | "version">) {
    restore.mutate(trashed, {
      onSuccess: () => toast.success("Restored"),
      onError: showError,
    });
  }

  return (transaction: Pick<TransactionResponse, "id" | "version">, onFailed?: () => void) =>
    moveToTrash.mutate(transaction, {
      onSuccess: (trashed) =>
        toast.success("Moved to Trash", {
          duration: ACTION_TOAST_MS,
          action: { label: "Undo", onClick: () => undo(trashed) },
        }),
      onError: (error) => {
        onFailed?.();
        showError(error);
      },
    });
}
