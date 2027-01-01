import type { LendingResponse, Paise } from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { saveErrorMessage } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { announceLendingSave } from "./announce.js";
import { useAddRepayment, useDeleteRepayment, useEditRepayment } from "./api.js";

export type Repayment = LendingResponse["repayments"][number];

/**
 * Saves, fixes or deletes a repayment and toasts as UI.md 7.1 says. The server's limit, a
 * repayment larger than what's left (FR-8.4), goes to `onLimit` to show under the amount; a stale
 * record shows Reload.
 */
export function useRepaymentSave(
  record: LendingResponse,
  onDone: () => void,
  onLimit: (message: string) => void,
) {
  const queryClient = useQueryClient();
  const add = useAddRepayment();
  const edit = useEditRepayment();
  const remove = useDeleteRepayment();
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const handlers = (message: string) => ({
    onSuccess: (saved: LendingResponse) => {
      onDone();
      announceLendingSave(saved, record, message);
    },
    onError: (error: unknown) => {
      if (handleStaleRecord(error, queryClient, queryKeys.lending.all(), onDone)) return;
      if (error instanceof ApiError && error.code === "RULE_VIOLATION")
        return onLimit(error.message);
      toast.error(saveErrorMessage(error));
    },
  });
  const { version } = record;
  const save = (existing: Repayment | null, amount: Paise, date: Repayment["date"]) => {
    if (existing === null) {
      const body = { version, amount, date, idempotencyKey };
      return add.mutate({ record, body }, handlers("Repayment saved"));
    }
    const change = { record, repaymentId: existing.id, body: { version, amount, date } };
    edit.mutate(change, handlers("Repayment updated"));
  };
  const destroy = (existing: Repayment) =>
    remove.mutate(
      { record, repaymentId: existing.id, body: { version } },
      handlers("Repayment deleted"),
    );
  return { save, destroy, busy: add.isPending || edit.isPending || remove.isPending };
}
