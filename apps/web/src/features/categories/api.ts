import type { CategoryResponse } from "@money-manager/shared";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";

/** All of the user's categories, Lending included (DESIGN 6.5). */
export function useCategories() {
  return useQuery({
    queryKey: queryKeys.categories.all(),
    queryFn: () => apiRequest<CategoryResponse[]>("/categories"),
  });
}
