import { randomUUID } from "node:crypto";
import { VALIDATION_MESSAGES as M, MAX_AMOUNT_PAISE, RULE_MESSAGES } from "@money-manager/shared";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../../clock.js";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { defaultCategoryId, transactionRequests } from "../../test-support/transaction-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";
const TODAY = "2026-11-24";
const RESPONSE_KEYS = [
  "amount",
  "categoryId",
  "currency",
  "date",
  "id",
  "note",
  "payee",
  "source",
  "type",
  "version",
];

let ctx: AuthTestContext;
let current: Date;
const clock: Clock = { now: () => new Date(current) };

beforeEach(async () => {
  current = new Date(NOW);
  ctx = await createAuthTestContext({}, undefined, { clock });
});

afterEach(async () => {
  await ctx.close();
});

const api = () => transactionRequests(ctx.app, ctx.config.APP_URL);
const transactions = () => ctx.db.db.collection("transactions");

async function signInWithFood() {
  const user = await ctx.signIn();
  const food = await defaultCategoryId(ctx.db.db, user.userId, "Food");
  return {
    ...user,
    food,
    expense: { type: "expense", amount: 12550, categoryId: food, date: TODAY },
  };
}

describe("POST /transactions", () => {
  it("[FR-4.1] [FR-4.5] [FR-5.1] [FR-9.6] saves a manual expense and returns it with 201", async () => {
    const { cookie, food, expense } = await signInWithFood();

    const res = await api().create(cookie, { ...expense, payee: " Cafe ", note: "Lunch" });

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      id: expect.stringMatching(/^[0-9a-f]{24}$/),
      type: "expense",
      amount: 12550,
      currency: "INR",
      categoryId: food,
      date: TODAY,
      payee: "Cafe",
      note: "Lunch",
      source: { kind: "manual" },
      version: 1,
    });
    expect(Object.keys(res.body.data).sort()).toEqual(RESPONSE_KEYS);
    expect(res.text).not.toMatch(/userId|_id|nameLower|idempotencyKey|deletedAt/);
  });

  it("[FR-4.2] saves income with an income category", async () => {
    const { cookie, userId } = await signInWithFood();
    const salary = await defaultCategoryId(ctx.db.db, userId, "Salary");

    const res = await api().create(cookie, {
      type: "income",
      amount: 5_000_000,
      categoryId: salary,
      date: TODAY,
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ type: "income", categoryId: salary });
  });

  it("[FR-9.1] stores the amount as an integer number of paise", async () => {
    const { cookie, expense } = await signInWithFood();

    const res = await api().create(cookie, expense);

    const stored = await transactions().findOne({});
    expect(stored?.amount).toBe(12550);
    expect(Number.isInteger(stored?.amount)).toBe(true);
    expect(res.body.data.amount).toBe(12550);
  });
});

describe("POST /transactions: field validation", () => {
  it("[FR-4.10] [FR-9.1] rejects zero, a fractional amount and more than ₹1,00,00,000 with 400", async () => {
    const { cookie, expense } = await signInWithFood();
    const cases = [
      [0, M.amountTooSmall],
      [125.5, M.amountNotWhole],
      [MAX_AMOUNT_PAISE + 1, M.amountTooLarge],
      ["12550", M.amountMissing],
    ] as const;

    for (const [amount, message] of cases) {
      const res = await api().create(cookie, { ...expense, amount });
      expect(res.status, String(amount)).toBe(400);
      expect(res.body.error.details).toEqual([{ field: "amount", message }]);
    }
    expect(await transactions().countDocuments()).toBe(0);
  });

  it("[FR-4.11] [FR-9.3] rejects a date after today in the user's timezone", async () => {
    const { cookie, expense } = await signInWithFood();

    const res = await api().create(cookie, { ...expense, date: "2026-11-25" });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: "date", message: M.dateInFuture }]);
  });

  it("[FR-9.7] [FR-4.11] accepts tomorrow's UTC date once it's today in Asia/Kolkata", async () => {
    const { cookie, expense } = await signInWithFood();
    current = new Date("2026-11-24T19:00:00.000Z"); // 00:30 on 25 November in Asia/Kolkata

    const res = await api().create(cookie, { ...expense, date: "2026-11-25" });

    expect(res.status).toBe(201);
    expect(res.body.data.date).toBe("2026-11-25");
  });

  it("[FR-4.12] rejects a payee over 100 and a note over 500 characters", async () => {
    const { cookie, expense } = await signInWithFood();

    const payee = await api().create(cookie, { ...expense, payee: "p".repeat(101) });
    const note = await api().create(cookie, { ...expense, note: "n".repeat(501) });
    const longest = await api().create(cookie, {
      ...expense,
      payee: "p".repeat(100),
      note: "n".repeat(500),
    });

    expect(payee.status).toBe(400);
    expect(payee.body.error.details).toEqual([{ field: "payee", message: M.payee.tooLong }]);
    expect(note.status).toBe(400);
    expect(note.body.error.details).toEqual([{ field: "note", message: M.note.tooLong }]);
    expect(longest.status).toBe(201);
  });
});

describe("POST /transactions: category rules", () => {
  it("[FR-4.3] refuses the built-in Lending category with 422", async () => {
    const { cookie, userId, expense } = await signInWithFood();
    const lending = await defaultCategoryId(ctx.db.db, userId, "Lending");

    for (const type of ["expense", "income"]) {
      const res = await api().create(cookie, { ...expense, type, categoryId: lending });
      expect(res.status, type).toBe(422);
      expect(res.body.error).toMatchObject({
        code: "RULE_VIOLATION",
        message: RULE_MESSAGES.lendingCategoryManual,
      });
    }
  });

  it("[FR-5.2] refuses a category of the other type with 422", async () => {
    const { cookie, userId, expense } = await signInWithFood();
    const salary = await defaultCategoryId(ctx.db.db, userId, "Salary");

    const res = await api().create(cookie, { ...expense, categoryId: salary });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.categoryTypeMismatch);
  });

  it("[FR-9.9] refuses a category that doesn't exist with 422", async () => {
    const { cookie, expense } = await signInWithFood();

    const res = await api().create(cookie, { ...expense, categoryId: "6730f1a2b3c4d5e6f7a8b9c0" });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.categoryNotFound);
  });

  it("[FR-4.1] refuses unknown fields, so the source and owner can't be set by the client", async () => {
    const { cookie, expense } = await signInWithFood();

    const res = await api().create(cookie, { ...expense, source: { kind: "bill" }, userId: "x" });

    expect(res.status).toBe(400);
    expect(await transactions().countDocuments()).toBe(0);
  });

  it("[FR-10.7] answers 401 without a session", async () => {
    const res = await request(ctx.app)
      .post("/api/v1/transactions")
      .set("Origin", new URL(ctx.config.APP_URL).origin)
      .send({});
    expect(res.status).toBe(401);
  });
});

describe("duplicate protection", () => {
  const RETRY_ID = randomUUID();

  it("[FR-4.14] returns the first transaction with 200 when the same idempotencyKey is retried", async () => {
    const { cookie, expense } = await signInWithFood();

    const first = await api().create(cookie, { ...expense, idempotencyKey: RETRY_ID });
    const retry = await api().create(cookie, { ...expense, idempotencyKey: RETRY_ID, amount: 999 });

    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.data).toEqual(first.body.data);
    expect(await transactions().countDocuments()).toBe(1);
  });

  it("[FR-4.14] creates only one transaction when two retries arrive at the same time", async () => {
    const { cookie, expense } = await signInWithFood();

    const results = await Promise.all([
      api().create(cookie, { ...expense, idempotencyKey: RETRY_ID }),
      api().create(cookie, { ...expense, idempotencyKey: RETRY_ID }),
    ]);

    expect(results.map((res) => res.status).sort()).toEqual([200, 201]);
    expect(results[0]?.body.data.id).toBe(results[1]?.body.data.id);
    expect(await transactions().countDocuments()).toBe(1);
  });

  it("[FR-4.14] [FR-9.9] keeps retry keys separate per user", async () => {
    const alice = await signInWithFood();
    const bob = await signInWithFood();

    const a = await api().create(alice.cookie, { ...alice.expense, idempotencyKey: RETRY_ID });
    const b = await api().create(bob.cookie, { ...bob.expense, idempotencyKey: RETRY_ID });

    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.data.id).not.toBe(a.body.data.id);
  });
});
