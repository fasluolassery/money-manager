import type { HomeResponse } from "@money-manager/shared";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";

export const homeQuery = queryOptions({
  queryKey: queryKeys.home(),
  queryFn: () => apiRequest<HomeResponse>("/home"),
});

/** Home's figures: balance, this month's totals, top categories and recent (DESIGN 6.5). */
export function useHome() {
  return useQuery(homeQuery);
}
