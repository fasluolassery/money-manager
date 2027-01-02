import { vi } from "vitest";

const ME = {
  name: "Save Fas",
  email: "save@example.com",
  timezone: "Asia/Kolkata",
  openingBalance: 0,
  openingBalanceDate: "2026-11-01",
  currency: "INR",
  lastBackupAt: null,
  onboardedAt: "2026-11-01T00:00:00.000Z",
  version: 1,
};
const category = (id: string, name: string, look: string, type: string, builtIn = false) => ({
  id,
  name,
  icon: look.split(" ")[1],
  colour: look.split(" ")[0],
  type,
  builtIn,
  version: 1,
});
export const CATEGORIES = [
  category("6730f1a2b3c4d5e6f7a8b901", "Food", "orange burger", "expense"),
  category("6730f1a2b3c4d5e6f7a8b902", "Rent", "violet house", "expense"),
  category("6730f1a2b3c4d5e6f7a8b903", "Salary", "green briefcase", "income"),
  category("6730f1a2b3c4d5e6f7a8b904", "Lending", "plum exchange", "both", true),
];
const RECENT = [{ categoryId: "6730f1a2b3c4d5e6f7a8b902" }];
export const SAVED = {
  id: "6730f1a2b3c4d5e6f7a8b9ff",
  type: "expense",
  amount: 35000,
  currency: "INR",
  categoryId: "6730f1a2b3c4d5e6f7a8b901",
  date: "2026-11-24",
  payee: null,
  note: null,
  source: { kind: "manual" },
  version: 1,
};

export type Reply = { status: number; body: unknown } | "offline";
/** What the app sent, and what the server answers to each save in turn. */
export interface FakeServer {
  posts: Record<string, unknown>[];
  trashed: string[];
  postReplies: Reply[];
}

export const ok = (data: unknown) => ({ status: 200, body: { success: true, data } });

/** Answers the Add page's requests on 24 November 2026; undo it with `unstubAllGlobals`. */
export function startServer(): FakeServer {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  const server: FakeServer = { posts: [], trashed: [], postReplies: [] };
  server.postReplies = [{ status: 201, body: { success: true, data: SAVED } }];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      let reply: Reply = ok(null);
      if (init?.method === "POST") {
        server.posts.push(JSON.parse(String(init.body)));
        reply = server.postReplies.shift() ?? ok(SAVED);
      } else if (init?.method === "DELETE") {
        server.trashed.push(url);
        reply = ok({ ...SAVED, deletedAt: "2026-11-24T10:00:00.000Z" });
      } else if (url.includes("/transactions/payees")) reply = ok({ payees: ["Swiggy"] });
      else if (url.endsWith("/me")) reply = ok(ME);
      else if (url.endsWith("/categories")) reply = ok(CATEGORIES);
      else if (url.includes("/transactions")) reply = ok({ items: RECENT, nextCursor: null });
      if (reply === "offline") throw new TypeError("Failed to fetch");
      const { status, body } = reply;
      return { ok: status < 400, status, json: async () => body };
    }),
  );
  return server;
}
