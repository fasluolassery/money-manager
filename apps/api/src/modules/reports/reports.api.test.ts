import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildTransactionDocument } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const getHome = (cookie: string) => request(ctx.app).get("/api/v1/home").set("Cookie", cookie);
const transactions = () => ctx.db.db.collection("transactions");

/** Sets the profile's opening balance directly, as the welcome screen would have. */
async function setOpening(userId: string, openingBalance: number, openingBalanceDate: string) {
  await ctx.db.db
    .collection("profiles")
    .updateOne({ userId }, { $set: { openingBalance, openingBalanceDate } });
}

describe("GET /home", () => {
  it("[FR-9.13] [FR-9.15] [FR-9.17] [FR-9.18] returns the exact balance for known data", async () => {
    const { cookie, userId } = await ctx.signIn();
    await setOpening(userId, 1_000_000, "2026-11-01");
    await transactions().insertMany([
      buildTransactionDocument({ userId, type: "income", amount: 5_500_000, date: "2026-11-01" }),
      buildTransactionDocument({ userId, type: "expense", amount: 35_000, date: "2026-11-20" }),
      // Lending counts like any other transaction (Spec Rule 9, Counting money).
      buildTransactionDocument({
        userId,
        type: "expense",
        amount: 200_000,
        source: { kind: "lending" },
      }),
      // Before the opening date: ignored.
      buildTransactionDocument({ userId, type: "expense", amount: 99_999, date: "2026-10-31" }),
      // In the Trash: ignored. A future deletion time keeps the TTL monitor away from it.
      buildTransactionDocument({ userId, amount: 77_777, deletedAt: new Date("2099-01-01") }),
    ]);

    const res = await getHome(cookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.balance).toBe(6_265_000);
  });

  it("[FR-9.16] returns a negative balance", async () => {
    const { cookie, userId } = await ctx.signIn();
    await setOpening(userId, -250_000, "2026-11-01");
    await transactions().insertOne(buildTransactionDocument({ userId, amount: 12_550 }));

    const res = await getHome(cookie);

    expect(res.body.data.balance).toBe(-262_550);
  });

  it("[FR-9.13] is the opening balance for a new user, with nothing internal", async () => {
    const { cookie } = await ctx.signIn();

    const res = await getHome(cookie);

    expect(res.body.data).toEqual({
      balance: 0,
      month: "2026-11",
      spent: 0,
      income: 0,
      topCategories: [],
      recent: [],
      billsDue: [],
      overdueLending: [],
      backupReminder: false,
      // home.periods.api.test.ts checks what the periods hold.
      periods: expect.any(Object),
      hasTransactions: false,
    });
    expect(res.text).not.toMatch(/userId|_id|nameLower|idempotencyKey/);
  });

  it("[FR-9.9] counts only the signed-in user's transactions", async () => {
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    await transactions().insertOne(
      buildTransactionDocument({ userId: alice.userId, type: "income", amount: 100 }),
    );

    expect((await getHome(bob.cookie)).body.data.balance).toBe(0);
    expect((await getHome(alice.cookie)).body.data.balance).toBe(100);
  });

  it("[FR-10.7] answers 401 without a session", async () => {
    expect((await request(ctx.app).get("/api/v1/home")).status).toBe(401);
  });
});
