import { RULE_MESSAGES } from "@money-manager/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import { buildBillCycleDocument, buildObjectId } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { defaultCategoryId } from "../../test-support/transaction-requests.js";

// 24 November 2026 in Asia/Kolkata.
const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const api = () => billRequests(ctx.app, ctx.config.APP_URL);
const electricity = { name: "Electricity", amount: 180_000, nextDueDate: "2026-11-26" };

describe("POST /bills", () => {
  it("[FR-7.1] [FR-7.2] creates a monthly bill in Bills, with nothing internal", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bills = await defaultCategoryId(ctx.db.db, userId, "Bills");

    const res = await api().create(cookie, electricity);

    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({
      id: expect.any(String),
      name: "Electricity",
      amount: 180_000,
      currency: "INR",
      categoryId: bills,
      frequency: "monthly",
      dueDay: 26,
      nextDueDate: "2026-11-26",
      paused: false,
      note: null,
      status: "upcoming",
      version: 1,
    });
  });

  it("[FR-7.1] refuses an income or Lending category and needs a category once Bills is gone", async () => {
    const { cookie, userId } = await ctx.signIn();
    const salary = await defaultCategoryId(ctx.db.db, userId, "Salary");
    const lending = await defaultCategoryId(ctx.db.db, userId, "Lending");

    expect((await api().create(cookie, { ...electricity, categoryId: salary })).status).toBe(422);
    expect((await api().create(cookie, { ...electricity, categoryId: lending })).status).toBe(422);
    await ctx.db.db.collection("categories").deleteOne({ userId, name: "Bills" });
    const res = await api().create(cookie, electricity);
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe("categoryId");
  });

  it("[FR-7.1] a retry with the same idempotencyKey returns the first bill", async () => {
    const { cookie } = await ctx.signIn();
    const retryUuid = crypto.randomUUID();

    const first = await api().create(cookie, { ...electricity, idempotencyKey: retryUuid });
    const second = await api().create(cookie, { ...electricity, idempotencyKey: retryUuid });

    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(second.body.data.id).toBe(first.body.data.id);
    expect(await ctx.db.db.collection("bills").countDocuments()).toBe(1);
  });
});

describe("GET /bills and /bills/:id", () => {
  it("[FR-7.1] [FR-9.4] lists bills next due first with their status; a past due date is overdue", async () => {
    const { cookie } = await ctx.signIn();
    await api().create(cookie, { ...electricity, name: "Later", nextDueDate: "2026-12-20" });
    await api().create(cookie, { ...electricity, name: "Overdue", nextDueDate: "2026-11-20" });

    const res = await api().list(cookie);

    expect(res.body.data.map((b: { name: string; status: string }) => [b.name, b.status])).toEqual([
      ["Overdue", "overdue"],
      ["Later", "later"],
    ]);
  });

  it("[FR-7.1] returns one bill with its cycles, newest first", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { id } = (await api().create(cookie, electricity)).body.data;
    const billId = buildObjectId({ hex: id });
    await ctx.db.db
      .collection("billCycles")
      .insertMany([
        buildBillCycleDocument({ userId, billId, dueDate: "2026-09-26" }),
        buildBillCycleDocument({ userId, billId, dueDate: "2026-10-26" }),
      ]);

    const res = await api().get(cookie, id);

    expect(res.body.data.cycles.map((c: { dueDate: string }) => c.dueDate)).toEqual([
      "2026-10-26",
      "2026-09-26",
    ]);
    expect(Object.keys(res.body.data.cycles[0]).sort()).toEqual([
      "amount",
      "dueDate",
      "id",
      "status",
      "transactionId",
    ]);
  });
});

describe("PATCH /bills/:id", () => {
  it("[FR-7.6] a new next due date becomes the remembered day", async () => {
    const { cookie } = await ctx.signIn();
    const { id } = (await api().create(cookie, electricity)).body.data;

    const res = await api().update(cookie, id, {
      version: 1,
      nextDueDate: "2026-12-31",
      amount: 200_000,
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      dueDay: 31,
      nextDueDate: "2026-12-31",
      amount: 200_000,
      version: 2,
    });
  });

  it("[FR-7.6] refuses a due date already paid or skipped, and still takes a later one", async () => {
    const { cookie } = await ctx.signIn();
    const { id } = (await api().create(cookie, electricity)).body.data;
    await api().act(cookie, id, "pay", { version: 1, amount: 180_000 });

    const same = await api().update(cookie, id, { version: 2, nextDueDate: "2026-11-26" });
    const later = await api().update(cookie, id, { version: 2, nextDueDate: "2026-11-27" });

    expect(same.status).toBe(422);
    expect(same.body.error.message).toBe(RULE_MESSAGES.billDueDateClosed);
    expect(later.status).toBe(200);
    expect((await api().act(cookie, id, "skip", { version: 3 })).status).toBe(200);
  });

  it("[FR-7.1] a stale version returns 409 and changes nothing", async () => {
    const { cookie } = await ctx.signIn();
    const { id } = (await api().create(cookie, electricity)).body.data;
    await api().update(cookie, id, { version: 1, name: "Power" });

    const res = await api().update(cookie, id, { version: 1, name: "Stale" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STALE_RECORD");
    expect((await api().get(cookie, id)).body.data.name).toBe("Power");
  });
});

describe("bills isolation", () => {
  it("[FR-7.1] another user's bill is a 404 on every endpoint and never listed", async () => {
    const alice = await ctx.signIn();
    const { id } = (await api().create(alice.cookie, electricity)).body.data;
    const bob = await ctx.signIn();

    expect((await api().list(bob.cookie)).body.data).toEqual([]);
    expect((await api().get(bob.cookie, id)).status).toBe(404);
    expect((await api().update(bob.cookie, id, { version: 1, name: "Mine" })).status).toBe(404);
    expect((await api().remove(bob.cookie, id, { version: 1 })).status).toBe(404);
    expect((await api().get(alice.cookie, id)).body.data.name).toBe("Electricity");
  });
});
