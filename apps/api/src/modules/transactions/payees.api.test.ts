import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildTransactionDocument } from "../../test-support/builders.js";
import { transactionRequests } from "../../test-support/transaction-requests.js";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext();
});

afterEach(async () => {
  await ctx.close();
});

const api = () => transactionRequests(ctx.app, ctx.config.APP_URL);
const transactions = () => ctx.db.db.collection("transactions");

type Used = { payee: string; date: string; deletedAt?: Date };

async function usePayees(userId: string, used: readonly Used[]) {
  await transactions().insertMany(
    used.map(({ payee, date, deletedAt }) =>
      buildTransactionDocument({ userId, payee, date, deletedAt: deletedAt ?? null }),
    ),
  );
}

describe("GET /transactions/payees", () => {
  it("[FR-4.13] typing 'sw' suggests Swiggy, used before, with nothing internal", async () => {
    const { cookie, userId } = await ctx.signIn();
    await usePayees(userId, [
      { payee: "Swiggy", date: "2026-11-20" },
      { payee: "Zomato", date: "2026-11-21" },
    ]);

    const res = await api().payees(cookie, { q: "sw" });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ payees: ["Swiggy"] });
  });

  it("[FR-4.13] lists distinct payees, most recently used first, at most 10", async () => {
    const { cookie, userId } = await ctx.signIn();
    const many = Array.from({ length: 12 }, (_, index) => ({
      payee: `Shop ${String(index + 1).padStart(2, "0")}`,
      date: `2026-11-${String(index + 1).padStart(2, "0")}`,
    }));
    await usePayees(userId, [
      ...many,
      { payee: "shop 01", date: "2026-11-30" },
      { payee: "Shop 05", date: "2026-10-01" },
    ]);

    const res = await api().payees(cookie, { q: "SHOP" });

    expect(res.body.data.payees).toEqual([
      "shop 01",
      "Shop 12",
      "Shop 11",
      "Shop 10",
      "Shop 09",
      "Shop 08",
      "Shop 07",
      "Shop 06",
      "Shop 05",
      "Shop 04",
    ]);
  });

  it("[FR-4.13] leaves out payees only used on transactions in the Trash", async () => {
    const { cookie, userId } = await ctx.signIn();
    await usePayees(userId, [
      { payee: "Swiggy", date: "2026-11-20", deletedAt: new Date("2099-01-01T00:00:00Z") },
    ]);

    const res = await api().payees(cookie, { q: "sw" });

    expect(res.body.data.payees).toEqual([]);
  });
});

describe("GET /transactions/payees input and isolation", () => {
  it("[FR-4.13] special characters in q match only themselves", async () => {
    const { cookie, userId } = await ctx.signIn();
    await usePayees(userId, [
      { payee: "Swiggy", date: "2026-11-20" },
      { payee: ".*Weird (shop)", date: "2026-11-21" },
    ]);

    const everything = await api().payees(cookie, { q: ".*" });
    const brackets = await api().payees(cookie, { q: "(" });

    expect(everything.status).toBe(200);
    expect(everything.body.data.payees).toEqual([".*Weird (shop)"]);
    expect(brackets.body.data.payees).toEqual([]);
  });

  it("[FR-4.13] needs something typed", async () => {
    const { cookie } = await ctx.signIn();

    const missing = await api().payees(cookie, {});
    const blank = await api().payees(cookie, { q: "   " });

    expect(missing.status).toBe(400);
    expect(blank.status).toBe(400);
    expect(missing.body.error.code).toBe("VALIDATION_ERROR");
  });

  it("[FR-4.13] never suggests another user's payees", async () => {
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    await usePayees(alice.userId, [{ payee: "Swiggy", date: "2026-11-20" }]);

    const res = await api().payees(bob.cookie, { q: "sw" });

    expect(res.status).toBe(200);
    expect(res.body.data.payees).toEqual([]);
  });
});
