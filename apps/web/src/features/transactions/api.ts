import type {
  CreateTransactionBody,
  TransactionListResponse,
  TransactionResponse,
  TrashedTransactionResponse,
} from "@money-manager/shared";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";

/** How many recent transactions decide the category order in the Add sheet (FR-4.8). */
export const RECENT_FOR_ORDER = 100;

/** The newest transactions, for recent-first categories and Home's first-run state. */
export function useRecentTransactions() {
  return useQuery({
    queryKey: queryKeys.transactions.list({ limit: RECENT_FOR_ORDER }),
    queryFn: () => apiRequest<TransactionListResponse>(`/transactions?limit=${RECENT_FOR_ORDER}`),
  });
}

/**
 * A new or trashed transaction changes the balance, lists, reports and payee suggestions
 * (DESIGN 8.11), so each of those refreshes.
 */
function refreshAfterTransactionChange(queryClient: QueryClient) {
  return Promise.all(
    [
      queryKeys.home(),
      queryKeys.transactions.all(),
      queryKeys.reports.all(),
      queryKeys.payees(),
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

/** Saves a manual transaction; a retry sends the same `idempotencyKey` (FR-4.14). */
export function useCreateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateTransactionBody) =>
      apiRequest<TransactionResponse>("/transactions", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => refreshAfterTransactionChange(queryClient),
  });
}

/** Moves a transaction to the Trash, e.g. Undo after saving (UI.md 7.1, FR-9.25). */
export function useMoveToTrash() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (transaction: Pick<TransactionResponse, "id" | "version">) =>
      apiRequest<TrashedTransactionResponse>(`/transactions/${transaction.id}`, {
        method: "DELETE",
        body: JSON.stringify({ version: transaction.version }),
      }),
    onSuccess: () => refreshAfterTransactionChange(queryClient),
  });
}
