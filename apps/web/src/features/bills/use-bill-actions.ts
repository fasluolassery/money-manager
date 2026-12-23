import type { BillResponse } from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { saveErrorMessage } from "@/features/users/api.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useBillAction, useDeleteBill, useResumeBill, useUndoBillCycle } from "./api.js";

/** Toasts last 6 seconds when they carry an action (UI.md 7.2). */
const ACTION_TOAST_MS = 6000;

/**
 * Skip, pause, resume, undo the latest cycle and delete, each with the feedback UI.md 7.1 gives
 * it: Skip toasts with Undo, the others name what happened. A stale bill shows Reload.
 */
export function useBillActions() {
  const queryClient = useQueryClient();
  const skip = useBillAction("skip");
  const pause = useBillAction("pause");
  const resume = useResumeBill();
  const undo = useUndoBillCycle();
  const remove = useDeleteBill();
  const onError = (error: unknown) => {
    if (handleStaleRecord(error, queryClient, queryKeys.bills.all())) return;
    toast.error(saveErrorMessage(error));
  };
  const undoCycle = (bill: BillResponse, message: string) =>
    undo.mutate({ bill }, { onSuccess: () => toast.success(message), onError });

  return {
    skip: (bill: BillResponse) =>
      skip.mutate(
        { bill },
        {
          onSuccess: (skipped) =>
            toast.success(`${bill.name} skipped this time`, {
              duration: ACTION_TOAST_MS,
              action: { label: "Undo", onClick: () => undoCycle(skipped, "Skip undone") },
            }),
          onError,
        },
      ),
    pause: (bill: BillResponse) =>
      pause.mutate({ bill }, { onSuccess: () => toast.success(`${bill.name} paused`), onError }),
    resume: (bill: BillResponse, nextDueDate: string, onDone: () => void) =>
      resume.mutate(
        { bill, nextDueDate },
        {
          onSuccess: () => {
            onDone();
            toast.success(`${bill.name} resumed`);
          },
          onError,
        },
      ),
    undoLatest: (bill: BillResponse) => undoCycle(bill, "Latest cycle undone"),
    remove: (bill: BillResponse, onDone: () => void) =>
      remove.mutate(
        { bill },
        {
          onSuccess: () => {
            onDone();
            toast.success(`${bill.name} deleted`);
          },
          onError,
        },
      ),
    busy: skip.isPending || pause.isPending || resume.isPending || undo.isPending,
  };
}
