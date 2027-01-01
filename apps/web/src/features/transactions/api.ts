import type {
  CreateTransactionBody,
  PayeeSuggestionsResponse,
  TransactionFilters,
  TransactionListResponse,
  TransactionResponse,
  TrashedTransactionResponse,
  TrashListResponse,
  UpdateTransactionBody,
} from "@money-manager/shared";
import {
  infiniteQueryOptions,
  keepPreviousData,
  type QueryClient,
  useInfiniteQuery,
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

/** The path for one page of a cursor-paged list (DESIGN 6.3). */
const pagePath = (base: string, cursor: string | null) =>
  cursor === null ? base : `${base}?cursor=${encodeURIComponent(cursor)}`;

/** The list's path: its filters, then the cursor of the page wanted (FR-5.10, DESIGN 6.3). */
function filteredPagePath(filters: TransactionFilters, cursor: string | null) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) query.set(key, String(value));
  if (cursor !== null) query.set("cursor", cursor);
  return query.size === 0 ? "/transactions" : `/transactions?${query}`;
}

export const transactionPagesQuery = (filters: TransactionFilters = {}) =>
  infiniteQueryOptions({
    queryKey: queryKeys.transactions.pages(filters),
    queryFn: ({ pageParam }) =>
      apiRequest<TransactionListResponse>(filteredPagePath(filters, pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });

/**
 * Transactions, newest first, a page at a time as the list scrolls, filtered by dates, category
 * and a search (FR-5.1, FR-5.10, DESIGN 6.3).
 */
export function useTransactionPages(filters: TransactionFilters = {}) {
  return useInfiniteQuery(transactionPagesQuery(filters));
}

/** The Trash, newest deletion first, a page at a time (FR-9.25). */
export function useTrashPages() {
  return useInfiniteQuery({
    queryKey: queryKeys.transactions.trash(),
    queryFn: ({ pageParam }) =>
      apiRequest<TrashListResponse>(pagePath("/transactions/trash", pageParam)),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
  });
}

/** Saves an edit to a manual transaction (FR-5.1); the body carries the version it last saw. */
export function useUpdateTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateTransactionBody }) =>
      apiRequest<TransactionResponse>(`/transactions/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    onSuccess: () => refreshAfterTransactionChange(queryClient),
  });
}

type Versioned = Pick<TransactionResponse, "id" | "version">;

/** Brings a transaction back from the Trash (FR-9.25). */
export function useRestoreTransaction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (transaction: Versioned) =>
      apiRequest<TransactionResponse>(`/transactions/${transaction.id}/restore`, {
        method: "POST",
        body: JSON.stringify({ version: transaction.version }),
      }),
    onSuccess: () => refreshAfterTransactionChange(queryClient),
  });
}

/** Deletes a transaction in the Trash for good (FR-9.25); it can't be undone. */
export function useDeletePermanently() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (transaction: Versioned) =>
      apiRequest<{ id: string }>(`/transactions/${transaction.id}/permanent`, {
        method: "DELETE",
        body: JSON.stringify({ version: transaction.version }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.transactions.trash() }),
  });
}
