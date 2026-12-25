import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildObjectId, buildTransactionDocument } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { defaultCategoryId } from "../../test-support/transaction-requests.js";

// 24 November 2026, mid-afternoon in Asia/Kolkata.
const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const get = (cookie: string, path: string, query: Record<string, string>) =>
  request(ctx.app).get(`/api/v1/reports/${path}`).query(query).set("Cookie", cookie);

/** The fixture month: November 2026 with October to compare and one older transaction. */
async function loadFixture(userId: string) {
  const db = ctx.db.db;
  await db
    .collection("profiles")
    .updateOne({ userId }, { $set: { openingBalanceDate: "2026-10-01" } });
  const id = async (name: string) =>
    buildObjectId({ hex: await defaultCategoryId(db, userId, name) });
  const food = await id("Food");
  const rent = await id("Rent");
  const transport = await id("Transport");
  const salary = await id("Salary");
  const lending = await id("Lending");
  const tx = (category: typeof food, amount: number, date: string, extra = {}) =>
    buildTransactionDocument({ userId, categoryId: category, amount, date, ...extra });
  const income = { type: "income" as const };
  const lent = { source: { kind: "lending" as const } };
  await db
    .collection("transactions")
    .insertMany([
      tx(salary, 5_500_000, "2026-11-01", income),
      tx(rent, 500_000, "2026-11-02"),
      tx(food, 400_000, "2026-11-05"),
      tx(food, 77_777, "2026-11-06", { deletedAt: new Date("2099-01-01") }),
      tx(lending, 200_000, "2026-11-10", lent),
      tx(lending, 100_000, "2026-11-12", { ...income, ...lent }),
      tx(food, 220_000, "2026-11-15"),
      tx(transport, 210_000, "2026-11-20"),
      tx(food, 50_000, "2026-11-23"),
      tx(salary, 5_500_000, "2026-10-01", income),
      tx(rent, 500_000, "2026-10-02"),
      tx(food, 580_000, "2026-10-05"),
      tx(transport, 240_000, "2026-10-24"),
      tx(food, 30_000, "2026-10-28"),
      tx(food, 10_000, "2026-08-15"),
    ]);
  return Object.fromEntries(
    Object.entries({ food, rent, transport, lending }).map(([k, v]) => [k, v.toHexString()]),
  );
}

/** The name, icon and colour the default categories have in every report (FR-5.4). */
const LABELS = {
  food: { name: "Food", icon: "burger", colour: "orange" },
  rent: { name: "Rent", icon: "house", colour: "violet" },
  transport: { name: "Transport", icon: "bus", colour: "blue" },
  lending: { name: "Lending", icon: "exchange", colour: "plum" },
};

describe("GET /reports/summary", () => {
  it("[FR-5.11] [FR-5.12] [FR-5.13] [FR-9.19] [FR-9.20] [FR-9.24] returns the exact figures for the fixture month", async () => {
    const { cookie, userId } = await ctx.signIn();
    const ids = await loadFixture(userId);

    const res = await get(cookie, "summary", { month: "2026-11" });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      month: "2026-11",
      firstMonth: "2026-08",
      lastMonth: "2026-11",
      spent: 1_580_000,
      income: 5_600_000,
      leftOver: 4_020_000,
      categories: [
        { categoryId: ids.food, ...LABELS.food, spent: 670_000, share: 42 },
        { categoryId: ids.rent, ...LABELS.rent, spent: 500_000, share: 32 },
        { categoryId: ids.transport, ...LABELS.transport, spent: 210_000, share: 13 },
        { categoryId: ids.lending, ...LABELS.lending, spent: 200_000, share: 13 },
      ],
    });
  });

  it("[FR-8.15] [FR-9.22] includeLending=false leaves Lending out of every total", async () => {
    const { cookie, userId } = await ctx.signIn();
    await loadFixture(userId);

    const res = await get(cookie, "summary", { month: "2026-11", includeLending: "false" });

    expect(res.body.data).toMatchObject({
      spent: 1_380_000,
      income: 5_500_000,
      leftOver: 4_120_000,
    });
    expect(
      res.body.data.categories.map((c: { name: string; share: number }) => [c.name, c.share]),
    ).toEqual([
      ["Food", 49],
      ["Rent", 36],
      ["Transport", 15],
    ]);
  });

  it("[FR-5.13] refuses a month outside the picker's range with 400", async () => {
    const { cookie, userId } = await ctx.signIn();
    await loadFixture(userId);

    const before = await get(cookie, "summary", { month: "2026-07" });
    const after = await get(cookie, "summary", { month: "2026-12" });
    const invalid = await get(cookie, "summary", { month: "November" });

    for (const res of [before, after, invalid]) {
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    }
  });
});

describe("GET /reports/trend", () => {
  it("[FR-5.15] returns spending per month, oldest first, with empty months as 0", async () => {
    const { cookie, userId } = await ctx.signIn();
    await loadFixture(userId);

    const three = await get(cookie, "trend", { months: "3" });
    const six = await get(cookie, "trend", {});

    expect(three.body.data.months).toEqual([
      { month: "2026-09", spent: 0 },
      { month: "2026-10", spent: 1_350_000 },
      { month: "2026-11", spent: 1_580_000 },
    ]);
    expect(six.body.data.months.map((m: { month: string }) => m.month)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    expect(six.body.data.months[2]).toEqual({ month: "2026-08", spent: 10_000 });
    expect((await get(cookie, "trend", { months: "13" })).status).toBe(400);
  });
});

describe("GET /reports/comparison", () => {
  it("[FR-5.16] [FR-9.23] compares 1–24 November with 1–24 October, per category", async () => {
    const { cookie, userId } = await ctx.signIn();
    const ids = await loadFixture(userId);

    const res = await get(cookie, "comparison", { month: "2026-11" });

    expect(res.body.data).toEqual({
      month: "2026-11",
      current: { from: "2026-11-01", to: "2026-11-24" },
      previous: { from: "2026-10-01", to: "2026-10-24" },
      categories: [
        {
          categoryId: ids.food,
          ...LABELS.food,
          spent: 670_000,
          previousSpent: 580_000,
          change: 90_000,
        },
        {
          categoryId: ids.rent,
          ...LABELS.rent,
          spent: 500_000,
          previousSpent: 500_000,
          change: 0,
        },
        {
          categoryId: ids.transport,
          ...LABELS.transport,
          spent: 210_000,
          previousSpent: 240_000,
          change: -30_000,
        },
        {
          categoryId: ids.lending,
          ...LABELS.lending,
          spent: 200_000,
          previousSpent: 0,
          change: 200_000,
        },
      ],
    });
    const noLending = await get(cookie, "comparison", {
      month: "2026-11",
      includeLending: "false",
    });
    expect(noLending.body.data.categories).toHaveLength(3);
  });
});

describe("reports isolation", () => {
  it("[FR-9.19] never counts another user's transactions in any report", async () => {
    const alice = await ctx.signIn();
    await loadFixture(alice.userId);
    const bob = await ctx.signIn();

    const summary = await get(bob.cookie, "summary", { month: "2026-11" });
    const trend = await get(bob.cookie, "trend", { months: "3" });
    const comparison = await get(bob.cookie, "comparison", { month: "2026-11" });

    expect(summary.body.data).toMatchObject({ spent: 0, income: 0, leftOver: 0, categories: [] });
    expect(trend.body.data.months.every((m: { spent: number }) => m.spent === 0)).toBe(true);
    expect(comparison.body.data.categories).toEqual([]);
  });
});
