import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import {
  buildBillCycleDocument,
  buildObjectId,
  buildTransactionDocument,
} from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import {
  categoryRequests,
  defaultCategoryId,
  transactionRequests,
} from "../../test-support/transaction-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const bills = () => billRequests(ctx.app, ctx.config.APP_URL);
const electricity = { name: "Electricity", amount: 180_000, nextDueDate: "2026-12-12" };

/** A bill with one paid cycle and its payment transaction, as paying it would leave them. */
async function billWithPayment(cookie: string, userId: string) {
  const { id } = (await bills().create(cookie, electricity)).body.data;
  const billId = buildObjectId({ hex: id });
  const { insertedId: transactionId } = await ctx.db.db.collection("transactions").insertOne(
    buildTransactionDocument({
      userId,
      amount: 175_000,
      date: "2026-11-12",
      source: { kind: "bill" },
    }),
  );
  await ctx.db.db.collection("billCycles").insertOne(
    buildBillCycleDocument({
      userId,
      billId,
      dueDate: "2026-11-12",
      status: "paid",
      amount: 175_000,
      transactionId,
    }),
  );
  return { id, transactionId: transactionId.toHexString() };
}

describe("DELETE /bills/:id", () => {
  it("[FR-7.17] [FR-9.28] deletes the bill and its cycles; its payments become editable", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { id, transactionId } = await billWithPayment(cookie, userId);

    const res = await bills().remove(cookie, id, { version: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id });
    expect((await bills().get(cookie, id)).status).toBe(404);
    expect(await ctx.db.db.collection("billCycles").countDocuments({ userId })).toBe(0);
    const transactions = transactionRequests(ctx.app, ctx.config.APP_URL);
    const kept = await transactions.get(cookie, transactionId);
    expect(kept.body.data).toMatchObject({
      amount: 175_000,
      source: { kind: "manual" },
      version: 2,
    });
    const edited = await transactions.update(cookie, transactionId, {
      version: 2,
      amount: 180_000,
    });
    expect(edited.status).toBe(200);
  });

  it("[FR-7.17] a stale version returns 409 and keeps the bill, cycles and payment as they were", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { id, transactionId } = await billWithPayment(cookie, userId);
    await bills().update(cookie, id, { version: 1, name: "Power" });

    const res = await bills().remove(cookie, id, { version: 1 });

    expect(res.status).toBe(409);
    expect((await bills().get(cookie, id)).body.data.cycles).toHaveLength(1);
    const payment = await ctx.db.db
      .collection("transactions")
      .findOne({ _id: buildObjectId({ hex: transactionId }) });
    expect(payment?.source).toEqual({ kind: "bill" });
  });
});

describe("deleting a category used by a bill", () => {
  it("[FR-5.8] needs a target and moves the bill there", async () => {
    const { cookie, userId } = await ctx.signIn();
    const shopping = await defaultCategoryId(ctx.db.db, userId, "Shopping");
    const other = await defaultCategoryId(ctx.db.db, userId, "Other");
    const { id } = (await bills().create(cookie, { ...electricity, categoryId: shopping })).body
      .data;
    const categories = categoryRequests(ctx.app, ctx.config.APP_URL);

    const refused = await categories.remove(cookie, shopping, { version: 1 });
    const moved = await categories.remove(cookie, shopping, {
      version: 1,
      moveToCategoryId: other,
    });

    expect(refused.status).toBe(422);
    expect(moved.status).toBe(200);
    expect((await bills().get(cookie, id)).body.data).toMatchObject({
      categoryId: other,
      version: 2,
    });
  });
});
