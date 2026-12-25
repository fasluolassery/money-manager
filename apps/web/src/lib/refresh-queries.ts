import { hashKey, type QueryClient, type QueryKey } from "@tanstack/react-query";

/**
 * Refreshes each query group a change touches (DESIGN 8.11). `deleted` is the record the change
 * removed: its page is still open for a moment, and asking for it again would show it as missing
 * just before the page closes. It is only marked out of date, so going back to it asks again.
 */
export async function refreshQueries(
  queryClient: QueryClient,
  groups: readonly QueryKey[],
  deleted?: QueryKey,
): Promise<void> {
  const gone = deleted === undefined ? undefined : hashKey(deleted);
  if (deleted !== undefined) {
    await queryClient.invalidateQueries({ queryKey: deleted, refetchType: "none" });
  }
  await Promise.all(
    groups.map((queryKey) =>
      queryClient.invalidateQueries({ queryKey, predicate: (query) => query.queryHash !== gone }),
    ),
  );
}
