import { VALIDATION_MESSAGES as M, RULE_MESSAGES } from "@money-manager/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildObjectId, buildTransactionDocument } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { defaultCategoryId, transactionRequests } from "../../test-support/transaction-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";
const TODAY = "2026-11-24";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const api = () => transactionRequests(ctx.app, ctx.config.APP_URL);
const transactions = () => ctx.db.db.collection("transactions");

/** A signed-in user with one saved ₹125.50 Food expense. */
async function signInWithExpense() {
  const user = await ctx.signIn();
  const food = await defaultCategoryId(ctx.db.db, user.userId, "Food");
  const res = await api().create(user.cookie, {
    type: "expense",
    amount: 12550,
    categoryId: food,
    date: TODAY,
    payee: "Cafe",
  });
  expect(res.status).toBe(201);
  return { ...user, food, id: res.body.data.id as string };
}

describe("PATCH /transactions/:id", () => {
  it("[FR-5.1] changes the fields sent, keeps the rest and bumps the version", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().update(cookie, id, {
      version: 1,
      amount: 9900,
      date: "2026-11-20",
      note: "Dinner",
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      id,
      amount: 9900,
      date: "2026-11-20",
      note: "Dinner",
      payee: "Cafe",
      version: 2,
    });
    expect(res.text).not.toMatch(/userId|_id|idempotencyKey|deletedAt/);
  });

  it("[FR-4.12] clears the payee when it's sent empty", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().update(cookie, id, { version: 1, payee: "  " });

    expect(res.body.data.payee).toBeNull();
  });
});

describe("PATCH /transactions/:id: type and category", () => {
  it("[FR-4.4] [D-22] switches an expense to income together with an income category", async () => {
    const { cookie, userId, id } = await signInWithExpense();
    const salary = await defaultCategoryId(ctx.db.db, userId, "Salary");

    const res = await api().update(cookie, id, { version: 1, type: "income", categoryId: salary });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ type: "income", categoryId: salary, version: 2 });
  });

  it("[FR-4.4] refuses a type switch without a category of the new type, and changes nothing", async () => {
    const { cookie, food, id } = await signInWithExpense();

    const alone = await api().update(cookie, id, { version: 1, type: "income" });
    const wrong = await api().update(cookie, id, { version: 1, type: "income", categoryId: food });

    for (const res of [alone, wrong]) {
      expect(res.status).toBe(422);
      expect(res.body.error.message).toBe(RULE_MESSAGES.categoryTypeMismatch);
    }
    expect((await api().get(cookie, id)).body.data).toMatchObject({ type: "expense", version: 1 });
  });

  it("[FR-4.3] refuses moving a manual transaction to the Lending category", async () => {
    const { cookie, userId, id } = await signInWithExpense();
    const lending = await defaultCategoryId(ctx.db.db, userId, "Lending");

    const res = await api().update(cookie, id, { version: 1, categoryId: lending });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.lendingCategoryManual);
  });
});

describe("PATCH /transactions/:id: validation and versions", () => {
  it("[FR-4.11] [FR-9.3] refuses a date in the future", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().update(cookie, id, { version: 1, date: "2026-11-25" });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: "date", message: M.dateInFuture }]);
  });

  it("[FR-4.10] [FR-9.1] refuses a fractional amount with 400", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().update(cookie, id, { version: 1, amount: 99.5 });

    expect(res.status).toBe(400);
  });

  it("[FR-9.10] [D-17] rejects a stale version with 409 STALE_RECORD and changes nothing", async () => {
    const { cookie, id } = await signInWithExpense();
    await api().update(cookie, id, { version: 1, amount: 5000 });

    const stale = await api().update(cookie, id, { version: 1, amount: 7000 });

    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe("STALE_RECORD");
    expect((await api().get(cookie, id)).body.data).toMatchObject({ amount: 5000, version: 2 });
  });

  it("[FR-9.10] requires the version", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().update(cookie, id, { amount: 5000 });

    expect(res.status).toBe(400);
  });
});

describe("PATCH /transactions/:id: what can be edited, and by whom", () => {
  it("[FR-5.1] refuses to edit a bill or lending transaction with 422", async () => {
    const { cookie, userId } = await ctx.signIn();
    for (const kind of ["bill", "lending"]) {
      const { insertedId } = await transactions().insertOne(
        buildTransactionDocument({ userId, source: { kind } as { kind: "bill" } }),
      );

      const res = await api().update(cookie, insertedId.toHexString(), { version: 1, amount: 1 });

      expect(res.status, kind).toBe(422);
      expect(res.body.error.message).toBe(RULE_MESSAGES.transactionNotManual);
    }
  });

  it("[FR-9.25] answers 404 for a trashed transaction", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { insertedId } = await transactions().insertOne(
      buildTransactionDocument({ userId, deletedAt: new Date(NOW) }),
    );

    const res = await api().update(cookie, insertedId.toHexString(), { version: 1, amount: 1 });

    expect(res.status).toBe(404);
  });

  it("[FR-9.9] answers 404 for another user's transaction and leaves it unchanged", async () => {
    const alice = await signInWithExpense();
    const bob = await ctx.signIn();

    const res = await api().update(bob.cookie, alice.id, { version: 1, amount: 1 });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    const stored = await transactions().findOne({ _id: buildObjectId({ hex: alice.id }) });
    expect(stored).toMatchObject({ amount: 12550, version: 1 });
  });

  it("[FR-9.9] refuses another user's category with 422", async () => {
    const alice = await signInWithExpense();
    const bob = await signInWithExpense();

    const res = await api().update(bob.cookie, bob.id, { version: 1, categoryId: alice.food });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.categoryNotFound);
  });
});
