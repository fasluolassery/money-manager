import type {
  CategoryResponse,
  CreateCategoryBody,
  DeleteCategoryBody,
  DeletedCategoryResponse,
  UpdateCategoryBody,
} from "@money-manager/shared";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";

/** All of the user's categories, Lending included (DESIGN 6.5). */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories.all(),
    queryFn: () => apiRequest<CategoryResponse[]>("/categories"),
  });
}

/** A category change shows in lists, reports, Home and bills, so each refreshes (DESIGN 8.11). */
async function refreshAfterCategoryChange(queryClient: QueryClient) {
  await Promise.all(
    [
      queryKeys.categories.all(),
      queryKeys.transactions.all(),
      queryKeys.reports.all(),
      queryKeys.home(),
      queryKeys.bills.all(),
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

const send = (method: string, body: object) => ({ method, body: JSON.stringify(body) });

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCategoryBody) =>
      apiRequest<CategoryResponse>("/categories", send("POST", body)),
    onSuccess: () => refreshAfterCategoryChange(queryClient),
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateCategoryBody }) =>
      apiRequest<CategoryResponse>(`/categories/${id}`, send("PATCH", body)),
    onSuccess: () => refreshAfterCategoryChange(queryClient),
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DeleteCategoryBody }) =>
      apiRequest<DeletedCategoryResponse>(`/categories/${id}`, send("DELETE", body)),
    onSuccess: () => refreshAfterCategoryChange(queryClient),
  });
}
