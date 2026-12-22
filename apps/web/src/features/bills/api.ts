import type { BillResponse, PayBillBody } from "@money-manager/shared";
import { type QueryClient, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";

/**
 * Paying a bill or undoing a cycle changes the bill, Home, the transaction list and Reports
 * (DESIGN 8.11), so each of those refreshes.
 */
function refreshAfterBillCycle(queryClient: QueryClient) {
  return Promise.all(
    [
      queryKeys.home(),
      queryKeys.bills.all(),
      queryKeys.transactions.all(),
      queryKeys.reports.all(),
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

type BillAction = { bill: Pick<BillResponse, "id" | "version"> };

/** Pays the bill's current cycle with the amount I confirm (FR-7.11–FR-7.14, UI.md 2.4). */
export function usePayBill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bill, amount }: BillAction & { amount: PayBillBody["amount"] }) =>
      apiRequest<BillResponse>(`/bills/${bill.id}/pay`, {
        method: "POST",
        body: JSON.stringify({ version: bill.version, amount }),
      }),
    onSuccess: () => refreshAfterBillCycle(queryClient),
  });
}

/** Undoes the bill's most recent cycle, e.g. Undo on the "paid" toast (FR-7.19, UI.md 7.1). */
export function useUndoBillCycle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bill }: BillAction) =>
      apiRequest<BillResponse>(`/bills/${bill.id}/undo`, {
        method: "POST",
        body: JSON.stringify({ version: bill.version }),
      }),
    onSuccess: () => refreshAfterBillCycle(queryClient),
  });
}
