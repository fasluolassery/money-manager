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
const rahul = { person: "Rahul", amount: 500_000, date: "2026-11-01" };

/** The record, its repayments and its transactions, to check they agree (FR-8.5, FR-8.10). */
async function state(cookie: string, userId: string, id: string) {
  const record = (await lending().get(cookie, id)).body.data;
  const transactions = await ctx.db.db
    .collection("transactions")
    .find({ userId }, { sort: { date: 1, amount: 1 } })
    .toArray();
  return {
    record,
    transactions: transactions.map((t) => ({
      id: t._id.toHexString(),
      type: t.type,
      amount: t.amount,
      date: t.date,
      repaymentId: t.source.repaymentId?.toHexString() ?? null,
    })),
  };
}

async function newRecord(cookie: string, body: object = rahul) {
  return (await lending().create(cookie, body)).body.data;
}

describe("POST /lending/:id/repayments", () => {
  it("[FR-8.3] [FR-8.5] adds a repayment and its income, and the record shows what remains", async () => {
    const { cookie, userId } = await ctx.signIn();
    const record = await newRecord(cookie);

    const response = await lending().repay(cookie, record.id, {
      version: 1,
      amount: 200_000,
      date: "2026-11-10",
    });

    expect(response.status).toBe(201);
    const { record: after, transactions } = await state(cookie, userId, record.id);
    expect(response.body.data).toEqual(after);
    expect(after).toMatchObject({
      totalRepaid: 200_000,
      remaining: 300_000,
      status: "open",
      version: 2,
    });
    const [repayment] = after.repayments;
    expect(Object.keys(repayment).sort()).toEqual(["amount", "date", "id", "transactionId"]);
    expect(transactions).toContainEqual({
      id: repayment.transactionId,
      type: "income",
      amount: 200_000,
      date: "2026-11-10",
      repaymentId: repayment.id,
    });
  });

  it("[FR-8.8] repaying money I borrowed is an expense", async () => {
    const { cookie, userId } = await ctx.signIn();
    const record = await newRecord(cookie, { ...rahul, direction: "borrowed" });

    await lending().repay(cookie, record.id, { version: 1, amount: 100_000, date: "2026-11-10" });

    const { transactions } = await state(cookie, userId, record.id);
    expect(transactions.map((t) => t.type)).toEqual(["income", "expense"]);
  });
});

describe("POST /lending/:id/repayments limits", () => {
  it("[FR-8.4] more than what remains returns 422 and changes nothing", async () => {
    const { cookie, userId } = await ctx.signIn();
    const record = await newRecord(cookie);
    const before = await state(cookie, userId, record.id);

    const response = await lending().repay(cookie, record.id, {
      version: 1,
      amount: 500_001,
      date: "2026-11-10",
    });

    expect(response.status).toBe(422);
    expect(await state(cookie, userId, record.id)).toEqual(before);
  });

  it("[FR-8.6] repaying the rest settles the record; deleting that repayment opens it again", async () => {
    const { cookie, userId } = await ctx.signIn();
    const record = await newRecord(cookie);

    const settled = await lending().repay(cookie, record.id, {
      version: 1,
      amount: 500_000,
      date: "2026-11-24",
    });
    const repaymentId = settled.body.data.repayments[0].id;
    const reopened = await lending().deleteRepayment(
      cookie,
      { id: record.id, repaymentId },
      { version: 2 },
    );

    expect(settled.body.data).toMatchObject({ status: "settled", remaining: 0, settledAt: NOW });
    expect(reopened.body.data).toMatchObject({
      status: "open",
      remaining: 500_000,
      settledAt: null,
    });
    const { transactions } = await state(cookie, userId, record.id);
    expect(transactions).toHaveLength(1);
  });
});

describe("POST /lending/:id/repayments checks", () => {
  it("[FR-8.3] a retry with the same idempotencyKey returns the record, even with the old version", async () => {
    const { cookie, userId } = await ctx.signIn();
    const record = await newRecord(cookie);
    const body = {
      version: 1,
      amount: 100_000,
      date: "2026-11-10",
      idempotencyKey: crypto.randomUUID(),
    };

    const first = await lending().repay(cookie, record.id, body);
    const again = await lending().repay(cookie, record.id, body);

    expect(again.status).toBe(200);
    expect(again.body.data).toEqual(first.body.data);
    expect((await state(cookie, userId, record.id)).transactions).toHaveLength(2);
  });

  it("[FR-8.3] the same repayment sent twice at once is saved once, and both get the record", async () => {
    const { cookie, userId } = await ctx.signIn();
    const record = await newRecord(cookie);
    const body = {
      version: 1,
      amount: 100_000,
      date: "2026-11-10",
      idempotencyKey: crypto.randomUUID(),
    };

    const both = await Promise.all([
      lending().repay(cookie, record.id, body),
      lending().repay(cookie, record.id, body),
    ]);

    expect(both.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(both[0].body.data).toEqual(both[1].body.data);
    expect((await state(cookie, userId, record.id)).transactions).toHaveLength(2);
  });

  it("[FR-8.3] a future date returns 400, and a stale version 409, both changing nothing", async () => {
    const { cookie, userId } = await ctx.signIn();
    const record = await newRecord(cookie);
    await lending().update(cookie, record.id, { version: 1, note: "Rent" });
    const before = await state(cookie, userId, record.id);

    const future = await lending().repay(cookie, record.id, {
      version: 2,
      amount: 1,
      date: "2026-11-25",
    });
    const stale = await lending().repay(cookie, record.id, {
      version: 1,
      amount: 1,
      date: "2026-11-10",
    });

    expect(future.status).toBe(400);
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe("STALE_RECORD");
    expect(await state(cookie, userId, record.id)).toEqual(before);
  });
});
