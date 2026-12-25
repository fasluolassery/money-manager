import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import { queryKeys } from "./query-keys.js";
import { refreshQueries } from "./refresh-queries.js";

/** A client with a goals list and one goal's page open, and how often each was asked for. */
async function openGoal() {
  const client = new QueryClient();
  const list = vi.fn(async () => []);
  const detail = vi.fn(async () => ({}));
  const open = [
    new QueryObserver(client, { queryKey: queryKeys.goals.list("active"), queryFn: list }),
    new QueryObserver(client, { queryKey: queryKeys.goals.detail("g1"), queryFn: detail }),
  ];
  for (const observer of open) observer.subscribe(() => {});
  await vi.waitFor(() => expect(client.isFetching()).toBe(0));
  return { client, list, detail };
}

describe("refreshQueries", () => {
  it("[FR-3.8] asks again for everything in the group", async () => {
    const { client, list, detail } = await openGoal();
    await refreshQueries(client, [queryKeys.goals.all()]);
    expect([list.mock.calls.length, detail.mock.calls.length]).toEqual([2, 2]);
  });

  it("[FR-3.8] never asks for the deleted record, but marks it out of date", async () => {
    const { client, list, detail } = await openGoal();
    await refreshQueries(client, [queryKeys.goals.all()], queryKeys.goals.detail("g1"));
    expect([list.mock.calls.length, detail.mock.calls.length]).toEqual([2, 1]);
    expect(client.getQueryState(queryKeys.goals.detail("g1"))?.isInvalidated).toBe(true);
  });
});
