import type {
  BillDetailResponse,
  BillResponse,
  CreateBillBody,
  PayBillBody,
  UpdateBillBody,
} from "@money-manager/shared";
import {
  type QueryClient,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";
import { refreshQueries } from "@/lib/refresh-queries.js";

/**
 * Paying a bill or undoing a cycle changes the bill, Home, the transaction list and Reports
 * (DESIGN 8.11), so each of those refreshes.
 */
function refreshAfterBillCycle(queryClient: QueryClient, deleted?: QueryKey) {
  return refreshQueries(
    queryClient,
    [
      queryKeys.home(),
      queryKeys.bills.all(),
      queryKeys.transactions.all(),
      queryKeys.reports.all(),
    ],
    deleted,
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

const send = (method: string, body: object) => ({ method, body: JSON.stringify(body) });

/** Every bill, next due first (FR-7.1, DESIGN 6.5). */
export function useBills() {
  return useQuery({
    queryKey: queryKeys.bills.list(),
    queryFn: () => apiRequest<BillResponse[]>("/bills"),
  });
}

/** One bill with its cycle history, newest first (FR-7.18). */
export function useBill(id: string) {
  return useQuery({
    queryKey: queryKeys.bills.detail(id),
    queryFn: () => apiRequest<BillDetailResponse>(`/bills/${id}`),
  });
}

/** A bill change refreshes the bills and Home, where bills due are shown (DESIGN 8.11). */
function useBillChange<T>(request: (variables: T) => Promise<BillResponse>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => refreshAfterBillCycle(queryClient),
  });
}

export function useCreateBill() {
  return useBillChange((body: CreateBillBody) =>
    apiRequest<BillResponse>("/bills", send("POST", body)),
  );
}

export function useUpdateBill() {
  return useBillChange(({ id, body }: { id: string; body: UpdateBillBody }) =>
    apiRequest<BillResponse>(`/bills/${id}`, send("PATCH", body)),
  );
}

/** Skip, pause and resume (FR-7.15, FR-7.16): each sends the version it last saw. */
export function useBillAction(action: "skip" | "pause") {
  return useBillChange(({ bill }: BillAction) =>
    apiRequest<BillResponse>(
      `/bills/${bill.id}/${action}`,
      send("POST", { version: bill.version }),
    ),
  );
}

export function useResumeBill() {
  return useBillChange(({ bill, nextDueDate }: BillAction & { nextDueDate: string }) =>
    apiRequest<BillResponse>(
      `/bills/${bill.id}/resume`,
      send("POST", { version: bill.version, nextDueDate }),
    ),
  );
}

/** Deletes the bill and its history; its past payments stay as transactions (FR-7.17). */
export function useDeleteBill() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bill }: BillAction) =>
      apiRequest<{ id: string }>(`/bills/${bill.id}`, send("DELETE", { version: bill.version })),
    onSuccess: (_deleted, { bill }) =>
      refreshAfterBillCycle(queryClient, queryKeys.bills.detail(bill.id)),
  });
}
