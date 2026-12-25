import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { fixedClock } from "../../test-support/clock.js";
import { lendingRequests } from "../../test-support/lending-requests.js";
import { defaultCategoryId, transactionRequests } from "../../test-support/transaction-requests.js";

// 15:30 on 24 Nov 2026 in India.
const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const lending = () => lendingRequests(ctx.app, ctx.config.APP_URL);
const transactions = () => ctx.db.db.collection("transactions");
const rahul = { person: "Rahul", amount: 500_000, date: "2026-11-01" };

describe("POST /lending", () => {
  it("[FR-8.1] [FR-8.8] lending creates the record and an expense in Lending", async () => {
    const { cookie, userId } = await ctx.signIn();

    const response = await lending().create(cookie, {
      ...rahul,
      dueDate: "2026-12-01",
      note: "Rent",
    });

    expect(response.status).toBe(201);
    const record = response.body.data;
    expect(record).toEqual({
      id: expect.any(String),
      person: "Rahul",
      direction: "lent",
      amount: 500_000,
      currency: "INR",
      date: "2026-11-01",
      dueDate: "2026-12-01",
      note: "Rent",
      transactionId: expect.any(String),
      totalRepaid: 0,
      remaining: 500_000,
      status: "open",
      settledAt: null,
      repayments: [],
      version: 1,
    });
    const [transaction] = await transactions().find({ userId }).toArray();
    expect(transaction?._id.toHexString()).toBe(record.transactionId);
    expect(transaction).toMatchObject({
      type: "expense",
      amount: 500_000,
      date: "2026-11-01",
      payee: "Rahul",
      note: "Rent",
      source: { kind: "lending" },
    });
    expect(transaction?.source.recordId.toHexString()).toBe(record.id);
    expect(transaction?.categoryId.toHexString()).toBe(
      await defaultCategoryId(ctx.db.db, userId, "Lending"),
    );
  });
});

describe("Lending transactions in the list", () => {
  it("[FR-8.8] [FR-12.6] a lending transaction names its record, so the list can open it", async () => {
    const { cookie } = await ctx.signIn();
    const record = (await lending().create(cookie, rahul)).body.data;

    const list = await transactionRequests(ctx.app, ctx.config.APP_URL).list(cookie);

    expect(list.status).toBe(200);
    expect(list.body.data.items[0].source).toEqual({ kind: "lending", recordId: record.id });
  });
});

describe("POST /lending types and retries", () => {
  it("[FR-8.8] borrowing creates income", async () => {
    const { cookie, userId } = await ctx.signIn();

    await lending().create(cookie, { ...rahul, direction: "borrowed" });

    expect(await transactions().findOne({ userId })).toMatchObject({ type: "income" });
  });

  it("[FR-8.1] a retry with the same idempotencyKey returns the first record", async () => {
    const { cookie, userId } = await ctx.signIn();
    const body = { ...rahul, idempotencyKey: crypto.randomUUID() };

    const first = await lending().create(cookie, body);
    const again = await lending().create(cookie, body);

    expect(again.status).toBe(200);
    expect(again.body.data).toEqual(first.body.data);
    expect(await ctx.db.db.collection("lendingRecords").countDocuments({ userId })).toBe(1);
    expect(await transactions().countDocuments({ userId })).toBe(1);
  });
});

describe("POST /lending sent twice at once", () => {
  it("[FR-8.1] saves one record and one transaction, and answers both with it", async () => {
    const { cookie, userId } = await ctx.signIn();
    const body = { ...rahul, idempotencyKey: crypto.randomUUID() };

    const both = await Promise.all([
      lending().create(cookie, body),
      lending().create(cookie, body),
    ]);

    expect(both.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(both[0].body.data).toEqual(both[1].body.data);
    expect(await ctx.db.db.collection("lendingRecords").countDocuments({ userId })).toBe(1);
    expect(await transactions().countDocuments({ userId })).toBe(1);
  }, 10_000);
});

describe("POST /lending dates", () => {
  it("[FR-9.4] refuses a future date and a due date before the date", async () => {
    const { cookie, userId } = await ctx.signIn();

    const future = await lending().create(cookie, { ...rahul, date: "2026-11-25" });
    const early = await lending().create(cookie, { ...rahul, dueDate: "2026-10-31" });

    expect(future.status).toBe(400);
    expect(future.body.error.details).toEqual([
      { field: "date", message: "Date can't be in the future" },
    ]);
    expect(early.status).toBe(400);
    expect(early.body.error.details).toEqual([
      { field: "dueDate", message: "Due date can't be before the date" },
    ]);
    expect(await transactions().countDocuments({ userId })).toBe(0);
  });
});

describe("GET /lending", () => {
  it("[FR-8.16] lists newest first and filters by direction and by open or settled", async () => {
    const { cookie } = await ctx.signIn();
    await lending().create(cookie, rahul);
    await lending().create(cookie, {
      person: "Asha",
      amount: 100_000,
      date: "2026-11-10",
      direction: "borrowed",
    });
    await lending().create(cookie, { person: "Vik", amount: 50_000, date: "2026-11-05" });
    const people = (response: { body: { data: { person: string }[] } }) =>
      response.body.data.map((r) => r.person);

    expect(people(await lending().list(cookie))).toEqual(["Asha", "Vik", "Rahul"]);
    expect(people(await lending().list(cookie, { direction: "lent" }))).toEqual(["Vik", "Rahul"]);
    expect(people(await lending().list(cookie, { status: "open" }))).toHaveLength(3);
    expect(people(await lending().list(cookie, { status: "settled" }))).toEqual([]);
    expect((await lending().list(cookie, { status: "closed" })).status).toBe(400);
  });

  it("[FR-8.7] a record past its due date shows as overdue, and one is fetched by id", async () => {
    const { cookie } = await ctx.signIn();
    const { id } = (await lending().create(cookie, { ...rahul, dueDate: "2026-11-20" })).body.data;

    const response = await lending().get(cookie, id);

    expect(response.body.data).toMatchObject({ id, status: "overdue" });
    expect(response.text).not.toMatch(/userId|_id|idempotencyKey/);
  });
});

describe("GET /lending/people", () => {
  it("[FR-8.2] suggests names used before, once each, most recent first", async () => {
    const { cookie } = await ctx.signIn();
    await lending().create(cookie, rahul);
    await lending().create(cookie, { ...rahul, person: "rahul", date: "2026-11-20" });
    await lending().create(cookie, { ...rahul, person: "Ravi", date: "2026-11-10" });
    await lending().create(cookie, { ...rahul, person: "Asha" });

    const response = await lending().people(cookie, "ra");

    expect(response.body.data).toEqual({ people: ["rahul", "Ravi"] });
    expect((await lending().people(cookie, ".*")).body.data).toEqual({ people: [] });
  });
});

describe("isolation", () => {
  it("[FR-8.1] another user's record is a 404 everywhere and never listed or suggested", async () => {
    const alice = await ctx.signIn();
    const { id } = (await lending().create(alice.cookie, rahul)).body.data;
    const bob = await ctx.signIn();

    expect((await lending().list(bob.cookie)).body.data).toEqual([]);
    expect((await lending().people(bob.cookie, "Ra")).body.data).toEqual({ people: [] });
    expect((await lending().get(bob.cookie, id)).status).toBe(404);
    expect((await lending().update(bob.cookie, id, { version: 1, person: "Mine" })).status).toBe(
      404,
    );
    expect((await lending().remove(bob.cookie, id, { version: 1 })).status).toBe(404);
    expect((await lending().get(alice.cookie, id)).body.data.person).toBe("Rahul");
  });
});
