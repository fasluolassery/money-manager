import type { HomeResponse } from "@money-manager/shared";
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/api-client.js";
import { queryKeys } from "@/lib/query-keys.js";

/** Home's figures; for now the overall balance (DESIGN 6.5, FR-9.13). */
export function useHome() {
  return useQuery({
    queryKey: queryKeys.home(),
    queryFn: () => apiRequest<HomeResponse>("/home"),
  });
}
