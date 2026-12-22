import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { fixedClock } from "../../test-support/clock.js";
import { lendingRequests } from "../../test-support/lending-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const lending = () => lendingRequests(ctx.app, ctx.config.APP_URL);

/** Rahul owes ₹5,000 and has repaid ₹2,000 and ₹1,000; the record is at version 3. */
async function partlyRepaid(cookie: string) {
  const record = (
    await lending().create(cookie, { person: "Rahul", amount: 500_000, date: "2026-11-01" })
  ).body.data;
  await lending().repay(cookie, record.id, { version: 1, amount: 200_000, date: "2026-11-05" });
  const after = await lending().repay(cookie, record.id, {
    version: 2,
    amount: 100_000,
    date: "2026-11-10",
  });
  const [first, second] = after.body.data.repayments;
  return { id: record.id as string, first, second };
}

async function transactionAmounts(userId: string) {
  const transactions = await ctx.db.db
    .collection("transactions")
    .find({ userId, "source.repaymentId": { $exists: true } }, { sort: { date: 1 } })
    .toArray();
  return transactions.map((t) => [t.date, t.amount]);
}

describe("PATCH /lending/:id/repayments/:repaymentId", () => {
  it("[FR-8.10] an edit updates the repayment and its transaction, oldest first", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { id, first } = await partlyRepaid(cookie);

    const response = await lending().editRepayment(
      cookie,
      { id, repaymentId: first.id },
      { version: 3, amount: 250_000, date: "2026-11-12" },
    );

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalRepaid: 350_000,
      remaining: 150_000,
      version: 4,
    });
    expect(response.body.data.repayments.map((r: { date: string }) => r.date)).toEqual([
      "2026-11-10",
      "2026-11-12",
    ]);
    expect(await transactionAmounts(userId)).toEqual([
      ["2026-11-10", 100_000],
      ["2026-11-12", 250_000],
    ]);
  });

  it("[FR-8.4] [FR-8.6] its own old amount doesn't count; it can settle, but not go past what's owed", async () => {
    const { cookie } = await ctx.signIn();
    const { id, first } = await partlyRepaid(cookie);
    const edit = (amount: number, version: number) =>
      lending().editRepayment(cookie, { id, repaymentId: first.id }, { version, amount });

    expect((await edit(400_001, 3)).status).toBe(422);
    const settled = await edit(400_000, 3);
    const reopened = await edit(300_000, 4);

    expect(settled.body.data).toMatchObject({ status: "settled", remaining: 0 });
    expect(reopened.body.data).toMatchObject({
      status: "open",
      remaining: 100_000,
      settledAt: null,
    });
  });

  it("[FR-8.10] a stale version or an unknown repayment changes nothing", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { id, first } = await partlyRepaid(cookie);

    const stale = await lending().editRepayment(
      cookie,
      { id, repaymentId: first.id },
      { version: 2, amount: 1 },
    );
    const missing = await lending().editRepayment(
      cookie,
      { id, repaymentId: "6730f1a2b3c4d5e6f7a8b9ff" },
      { version: 3, amount: 1 },
    );

    expect(stale.status).toBe(409);
    expect(missing.status).toBe(404);
    expect(await transactionAmounts(userId)).toEqual([
      ["2026-11-05", 200_000],
      ["2026-11-10", 100_000],
    ]);
  });
});

describe("DELETE /lending/:id/repayments/:repaymentId", () => {
  it("[FR-8.13] removes the repayment and its transaction", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { id, first, second } = await partlyRepaid(cookie);

    const response = await lending().deleteRepayment(
      cookie,
      { id, repaymentId: first.id },
      { version: 3 },
    );

    expect(response.body.data.repayments).toEqual([second]);
    expect(response.body.data).toMatchObject({ totalRepaid: 100_000, version: 4 });
    expect(await transactionAmounts(userId)).toEqual([["2026-11-10", 100_000]]);
  });

  it("[FR-8.13] a stale version keeps the repayment and its transaction", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { id, first } = await partlyRepaid(cookie);

    const response = await lending().deleteRepayment(
      cookie,
      { id, repaymentId: first.id },
      { version: 2 },
    );

    expect(response.status).toBe(409);
    expect(await transactionAmounts(userId)).toHaveLength(2);
  });
});

describe("isolation", () => {
  it("[FR-8.3] another user's record is a 404 for every repayment endpoint", async () => {
    const alice = await ctx.signIn();
    const { id, first } = await partlyRepaid(alice.cookie);
    const bob = await ctx.signIn();
    const path = { id, repaymentId: first.id };

    expect(
      (await lending().repay(bob.cookie, id, { version: 3, amount: 1, date: "2026-11-10" })).status,
    ).toBe(404);
    expect(
      (await lending().editRepayment(bob.cookie, path, { version: 3, amount: 1 })).status,
    ).toBe(404);
    expect((await lending().deleteRepayment(bob.cookie, path, { version: 3 })).status).toBe(404);
    expect(await transactionAmounts(alice.userId)).toHaveLength(2);
  });
});
