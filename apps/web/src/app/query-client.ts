import { QueryClient } from "@tanstack/react-query";
import { shouldRetry } from "@/lib/should-retry.js";

/** Data this fresh isn't asked for again when a second screen part needs it (DESIGN 8.11). */
const FRESH_MS = 5_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: shouldRetry, refetchOnWindowFocus: true, staleTime: FRESH_MS },
    mutations: { retry: false },
  },
});
