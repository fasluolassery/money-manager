import { vi } from "vitest";

export const ME = {
  name: "List Fas",
  email: "list@example.com",
  timezone: "Asia/Kolkata",
  openingBalance: 0,
  openingBalanceDate: "2026-11-01",
  currency: "INR",
  lastBackupAt: null,
  onboardedAt: "2026-11-01T00:00:00.000Z",
  version: 1,
};

const category = (id: string, name: string, look: string, type: string) => ({
  id,
  name,
  icon: look.split(" ")[1],
  colour: look.split(" ")[0],
  type,
  builtIn: false,
  version: 1,
});

export const FOOD = "6730f1a2b3c4d5e6f7a8b901";
export const BILLS = "6730f1a2b3c4d5e6f7a8b902";
export const CATEGORIES = [
  category(FOOD, "Food", "orange burger", "expense"),
  category(BILLS, "Bills", "slate receipt", "expense"),
  category("6730f1a2b3c4d5e6f7a8b903", "Salary", "green briefcase", "income"),
];

/** A transaction as the API returns it. */
export function transaction(id: string, date: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    type: "expense",
    amount: 35_000,
    currency: "INR",
    categoryId: FOOD,
    date,
    payee: null,
    note: null,
    source: { kind: "manual" },
    version: 1,
    ...overrides,
  };
}

export type Call = { method: string; url: string; body: unknown };

/**
 * Stubs `fetch` for the transaction screens: `routes` answers by method and path (the query
 * left on), and every call is recorded so a test can check what was sent.
 */
export function stubTransactionsApi(routes: (call: Call) => unknown) {
  const calls: Call[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const call = {
        method: init?.method ?? "GET",
        url,
        body: init?.body === undefined ? undefined : JSON.parse(String(init.body)),
      };
      calls.push(call);
      let data = routes(call);
      if (data === undefined) {
        if (url.endsWith("/me")) data = ME;
        else if (url.endsWith("/categories")) data = CATEGORIES;
        else data = { items: [], nextCursor: null };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
  return calls;
}
