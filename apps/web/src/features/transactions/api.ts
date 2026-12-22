import type {
  CreateTransactionBody,
  PayeeSuggestionsResponse,
  TransactionListResponse,
  TransactionResponse,
  TrashedTransactionResponse,
} from "@money-manager/shared";
import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useDebouncedValue } from "@/lib/use-debounced-value.js";

/** How many recent transactions decide the category order in the Add sheet (FR-4.8). */
export const RECENT_FOR_ORDER = 100;

/** The newest transactions, for recent-first categories and Home's first-run state. */
export function useRecentTransactions() {
  return useQuery({
    queryKey: queryKeys.transactions.list({ limit: RECENT_FOR_ORDER }),
    queryFn: () => apiRequest<TransactionListResponse>(`/transactions?limit=${RECENT_FOR_ORDER}`),
  });
}

/** How long typing pauses before payee suggestions are fetched. */
const PAYEE_SEARCH_DELAY_MS = 200;

/**
 * Payees used before that start with what's typed, most recently used first (FR-4.13). Nothing
 * is fetched for an empty field, and the last suggestions stay up while the next ones load.
 */
export function usePayeeSuggestions(typed: string): string[] {
  const q = useDebouncedValue(typed.trim(), PAYEE_SEARCH_DELAY_MS);
  const { data } = useQuery({
    queryKey: queryKeys.payeeSearch(q),
    queryFn: () =>
      apiRequest<PayeeSuggestionsResponse>(`/transactions/payees?q=${encodeURIComponent(q)}`),
    enabled: q !== "",
    placeholderData: keepPreviousData,
  });
  return typed.trim() === "" ? [] : (data?.payees ?? []);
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
