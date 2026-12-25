import { vi } from "vitest";

/** A goal as the API returns it, for the goals screen tests. */
export function goalResponse(overrides: Record<string, unknown> = {}) {
  return {
    id: "6730f1a2b3c4d5e6f7a8b9f1",
    name: "Goa trip",
    targetAmount: 2_000_000,
    currency: "INR",
    deadline: "2027-01-08",
    icon: "beach",
    colour: "blue",
    saved: 1_400_000,
    remaining: 600_000,
    percent: 70,
    status: "active",
    completedAt: null,
    contributions: [
      { id: "6730f1a2b3c4d5e6f7a8b9c1", amount: 800_000, date: "2026-10-05" },
      { id: "6730f1a2b3c4d5e6f7a8b9c2", amount: 600_000, date: "2026-11-04" },
    ],
    version: 3,
    ...overrides,
  };
}

export type Call = { url: string; method: string; body: unknown };

/** A reply that fails as the API does, e.g. a 422 rule violation with its message. */
export class ApiFailure {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly message: string,
  ) {}
}
type Reply = (call: Call) => unknown;

/**
 * Stubs `fetch` with `routes`: the first whose key the URL ends with (and, for "METHOD path"
 * keys, whose method matches) answers. Every call is recorded.
 */
export function stubApi(routes: Record<string, Reply>) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const call = { url, method, body: init.body ? JSON.parse(String(init.body)) : undefined };
      calls.push(call);
      const path = url.split("?")[0] ?? url;
      const match = Object.entries(routes).find(([key]) => {
        const [m, p] = key.includes(" ") ? key.split(" ") : ["GET", key];
        return m === method && (path.endsWith(p ?? "") || url.endsWith(p ?? ""));
      });
      const data = match
        ? match[1](call)
        : url.endsWith("/me")
          ? { timezone: "Asia/Kolkata" }
          : null;
      if (data instanceof ApiFailure) {
        const error = { code: data.code, message: data.message };
        return { ok: false, status: data.status, json: async () => ({ success: false, error }) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
  return calls;
}
