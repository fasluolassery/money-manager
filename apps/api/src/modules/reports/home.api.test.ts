import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildObjectId, buildTransactionDocument } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { defaultCategoryId, transactionRequests } from "../../test-support/transaction-requests.js";

let ctx: AuthTestContext;

async function start(now: string) {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(now) });
}

afterEach(async () => {
  await ctx.close();
});

const getHome = (cookie: string) => request(ctx.app).get("/api/v1/home").set("Cookie", cookie);
const getSummary = (cookie: string, month: string) =>
  request(ctx.app).get("/api/v1/reports/summary").query({ month }).set("Cookie", cookie);

async function categoryIds(userId: string) {
  const id = async (name: string) =>
    buildObjectId({ hex: await defaultCategoryId(ctx.db.db, userId, name) });
  return {
    food: await id("Food"),
    rent: await id("Rent"),
    bus: await id("Transport"),
    lend: await id("Lending"),
    salary: await id("Salary"),
  };
}

describe("GET /home and the opening balance", () => {
  it("[FR-9.21] counts spending from before the opening balance date in the month, not the balance", async () => {
    await start("2026-11-24T10:00:00.000Z");
    const { cookie, userId } = await ctx.signIn();
    const { food } = await categoryIds(userId);
    await request(ctx.app)
      .patch("/api/v1/me")
      .set("Cookie", cookie)
      .set("Origin", new URL(ctx.config.APP_URL).origin)
      .send({
        version: 1,
        timezone: "Asia/Kolkata",
        openingBalance: 100_000,
        openingBalanceDate: "2026-11-10",
      })
      .expect(200);
    const spend = (amount: number, date: string) =>
      buildTransactionDocument({ userId, categoryId: food, amount, date });
    await ctx.db.db
      .collection("transactions")
      .insertMany([spend(30_000, "2026-11-05"), spend(20_000, "2026-11-12")]);

    const home = (await getHome(cookie)).body.data;

    expect(home).toMatchObject({ spent: 50_000, balance: 80_000 });
  });
});

describe("GET /home month figures", () => {
  it("[FR-12.3] [FR-9.19] [FR-9.22] matches the Reports summary for this month, Lending included", async () => {
    await start("2026-11-24T10:00:00.000Z");
    const { cookie, userId } = await ctx.signIn();
    const c = await categoryIds(userId);
    const tx = (categoryId: typeof c.food, amount: number, date: string, extra = {}) =>
      buildTransactionDocument({ userId, categoryId, amount, date, ...extra });
    await ctx.db.db
      .collection("transactions")
      .insertMany([
        tx(c.salary, 5_500_000, "2026-11-01", { type: "income" }),
        tx(c.food, 670_000, "2026-11-05"),
        tx(c.rent, 500_000, "2026-11-02"),
        tx(c.bus, 210_000, "2026-11-20"),
        tx(c.lend, 200_000, "2026-11-10", { source: { kind: "lending" } }),
        tx(c.food, 99_000, "2026-10-31"),
      ]);

    const home = (await getHome(cookie)).body.data;
    const summary = (await getSummary(cookie, "2026-11")).body.data;

    expect(home).toMatchObject({ month: "2026-11", spent: 1_580_000, income: 5_500_000 });
    expect(home.spent).toBe(summary.spent);
    expect(home.income).toBe(summary.income);
    expect(home.topCategories).toEqual(summary.categories.slice(0, 3));
    expect(home.topCategories.map((t: { name: string }) => t.name)).toEqual([
      "Food",
      "Rent",
      "Transport",
    ]);
  });

  it("[FR-12.3] counts a transaction added at 23:50 IST in that day's month", async () => {
    // 30 November 2026, 23:50 in Asia/Kolkata (18:20 UTC).
    await start("2026-11-30T18:20:00.000Z");
    const { cookie, userId } = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, userId, "Food");
    const created = await transactionRequests(ctx.app, ctx.config.APP_URL).create(cookie, {
      type: "expense",
      amount: 35_000,
      categoryId: food,
      date: "2026-11-30",
    });
    expect(created.status).toBe(201);

    const home = (await getHome(cookie)).body.data;

    expect(home).toMatchObject({ month: "2026-11", spent: 35_000 });
  });

  it("[FR-12.3] starts the new month just after midnight IST", async () => {
    // 1 December 2026, 00:01 in Asia/Kolkata (18:31 UTC on 30 November).
    await start("2026-11-30T18:31:00.000Z");
    const { cookie, userId } = await ctx.signIn();
    await ctx.db.db
      .collection("transactions")
      .insertOne(buildTransactionDocument({ userId, amount: 35_000, date: "2026-11-30" }));

    const home = (await getHome(cookie)).body.data;

    expect(home).toMatchObject({ month: "2026-12", spent: 0, topCategories: [] });
    expect(home.recent).toHaveLength(1);
  });
});

describe("GET /home recent", () => {
  it("[FR-12.3] shows exactly the 5 newest transactions outside the Trash", async () => {
    await start("2026-11-24T10:00:00.000Z");
    const { cookie, userId } = await ctx.signIn();
    const documents = Array.from({ length: 7 }, (_, index) =>
      buildTransactionDocument({
        userId,
        amount: (index + 1) * 100,
        date: `2026-11-${10 + index}`,
      }),
    );
    documents.push(
      buildTransactionDocument({
        userId,
        amount: 9_999,
        date: "2026-11-23",
        deletedAt: new Date("2099-01-01"),
      }),
    );
    await ctx.db.db.collection("transactions").insertMany(documents);

    const { recent } = (await getHome(cookie)).body.data;

    expect(recent.map((t: { amount: number }) => t.amount)).toEqual([700, 600, 500, 400, 300]);
    expect(Object.keys(recent[0]).sort()).toEqual([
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
    ]);
  });
});
