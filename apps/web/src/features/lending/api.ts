import type {
  CreateLendingBody,
  CreateRepaymentBody,
  DeletedLendingResponse,
  LendingDirection,
  LendingPeopleResponse,
  LendingResponse,
  UpdateLendingBody,
  UpdateRepaymentBody,
} from "@money-manager/shared";
import {
  keepPreviousData,
  type QueryClient,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";
import { refreshQueries } from "@/lib/refresh-queries.js";
import { useDebouncedValue } from "@/lib/use-debounced-value.js";

const send = (method: string, body: object) => ({ method, body: JSON.stringify(body) });
const PEOPLE_SEARCH_DELAY_MS = 200;

export type LendingFilters = { direction: LendingDirection | "all"; status: "open" | "settled" };

/** Records filtered by direction and by open (overdue included) or settled (FR-8.16); null is all. */
export function useLendingRecords(filters: LendingFilters | null, enabled = true) {
  const direction = filters?.direction ?? "all";
  const status = filters?.status ?? "all";
  const query = new URLSearchParams();
  if (direction !== "all") query.set("direction", direction);
  if (status !== "all") query.set("status", status);
  const search = query.size === 0 ? "" : `?${query}`;
  return useQuery({
    queryKey: queryKeys.lending.list(direction, status),
    queryFn: () => apiRequest<LendingResponse[]>(`/lending${search}`),
    enabled,
  });
}

export function useLendingRecord(id: string) {
  return useQuery({
    queryKey: queryKeys.lending.detail(id),
    queryFn: () => apiRequest<LendingResponse>(`/lending/${id}`),
  });
}

/** Names used before that start with what's typed (FR-8.2). */
export function usePeopleSuggestions(typed: string): string[] {
  const q = useDebouncedValue(typed.trim(), PEOPLE_SEARCH_DELAY_MS);
  const { data } = useQuery({
    queryKey: queryKeys.lending.people(q),
    queryFn: () => apiRequest<LendingPeopleResponse>(`/lending/people?q=${encodeURIComponent(q)}`),
    enabled: q !== "",
    placeholderData: keepPreviousData,
  });
  return typed.trim() === "" ? [] : (data?.people ?? []);
}

/**
 * A record or repayment change moves money, so the records, Home, the transaction list and
 * Reports all refresh (DESIGN 8.11).
 */
function refreshAfterLendingChange(queryClient: QueryClient, deleted?: QueryKey) {
  return refreshQueries(
    queryClient,
    [
      queryKeys.lending.all(),
      queryKeys.home(),
      queryKeys.transactions.all(),
      queryKeys.reports.all(),
    ],
    deleted,
  );
}

function useLendingChange<T>(request: (variables: T) => Promise<LendingResponse>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: request,
    onSuccess: () => refreshAfterLendingChange(queryClient),
  });
}

type Change<B> = { record: Pick<LendingResponse, "id">; body: B };
type RepaymentChange<B> = Change<B> & { repaymentId: string };

export function useCreateLending() {
  return useLendingChange((body: CreateLendingBody) =>
    apiRequest<LendingResponse>("/lending", send("POST", body)),
  );
}

export function useUpdateLending() {
  return useLendingChange(({ record, body }: Change<UpdateLendingBody>) =>
    apiRequest<LendingResponse>(`/lending/${record.id}`, send("PATCH", body)),
  );
}

export function useAddRepayment() {
  return useLendingChange(({ record, body }: Change<CreateRepaymentBody>) =>
    apiRequest<LendingResponse>(`/lending/${record.id}/repayments`, send("POST", body)),
  );
}

export function useEditRepayment() {
  return useLendingChange(({ record, repaymentId, body }: RepaymentChange<UpdateRepaymentBody>) =>
    apiRequest<LendingResponse>(
      `/lending/${record.id}/repayments/${repaymentId}`,
      send("PATCH", body),
    ),
  );
}

export function useDeleteRepayment() {
  return useLendingChange(({ record, repaymentId, body }: RepaymentChange<{ version: number }>) =>
    apiRequest<LendingResponse>(
      `/lending/${record.id}/repayments/${repaymentId}`,
      send("DELETE", body),
    ),
  );
}

/** Deletes a record, its repayments and all their transactions for good (FR-8.14). */
export function useDeleteLending() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (record: Pick<LendingResponse, "id" | "version">) =>
      apiRequest<DeletedLendingResponse>(
        `/lending/${record.id}`,
        send("DELETE", { version: record.version }),
      ),
    onSuccess: (_deleted, record) =>
      refreshAfterLendingChange(queryClient, queryKeys.lending.detail(record.id)),
  });
}
