import { type HomeResponse, sumPaise } from "@money-manager/shared";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildObjectId, buildTransactionDocument } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { defaultCategoryId } from "../../test-support/transaction-requests.js";

let ctx: AuthTestContext;

/** Signs in at `now`; by default it is noon in India on Friday 1 January 2027. */
async function start(now = "2027-01-01T06:30:00.000Z") {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(now) });
  return ctx.signIn();
}

afterEach(async () => {
  await ctx.close();
});

async function getHome(cookie: string): Promise<HomeResponse> {
  const response = await request(ctx.app).get("/api/v1/home").set("Cookie", cookie).expect(200);
  return response.body.data;
}

type Extra = Parameters<typeof buildTransactionDocument>[0];

/** Saves one expense per row: its category's name, amount and date. */
async function spend(userId: string, rows: [string, number, string, Extra?][]) {
  const documents = await Promise.all(
    rows.map(async ([name, amount, date, extra]) => {
      const categoryId = buildObjectId({ hex: await defaultCategoryId(ctx.db.db, userId, name) });
      return buildTransactionDocument({ userId, categoryId, amount, date, ...extra });
    }),
  );
  await ctx.db.db.collection("transactions").insertMany(documents);
}

const amounts = (rows: { amount: number }[]) => rows.map((row) => row.amount);

describe("GET /home periods", () => {
  it("[FR-12.3] [FR-14.7] a week that crosses the year counts both sides, the month only its own", async () => {
    const { cookie, userId } = await start();
    await spend(userId, [
      ["Food", 500, "2026-12-27"],
      ["Food", 3_000, "2026-12-28"],
      ["Rent", 200, "2026-12-31"],
      ["Food", 70, "2027-01-01"],
    ]);

    const { month, week, day } = (await getHome(cookie)).periods;

    expect(month).toMatchObject({ from: "2027-01-01", to: "2027-01-31", spent: 70 });
    expect(week).toMatchObject({ from: "2026-12-28", to: "2027-01-03", spent: 3_270 });
    expect(day).toMatchObject({ from: "2027-01-01", to: "2027-01-01", spent: 70, bars: [] });
    expect(amounts(week.recent)).toEqual([70, 200, 3_000]);
    expect(amounts(month.recent)).toEqual([70]);
    expect(week.categories.map((c) => [c.name, c.spent, c.share])).toEqual([
      ["Food", 3_070, 94],
      ["Rent", 200, 6],
    ]);
  });

  it("[FR-12.3] the bars add up to the spent figure, Lending included", async () => {
    const { cookie, userId } = await start("2027-01-31T06:30:00.000Z");
    await spend(userId, [
      ["Food", 100, "2027-01-07"],
      ["Food", 20, "2027-01-08"],
      ["Lending", 3, "2027-01-25", { source: { kind: "lending" } }],
      ["Food", 4, "2027-01-31"],
    ]);

    const { month, week } = (await getHome(cookie)).periods;

    expect(month.bars.map((bar) => bar.spent)).toEqual([100, 20, 0, 3, 4]);
    expect(week.bars.map((bar) => bar.spent)).toEqual([3, 0, 0, 0, 0, 0, 4]);
    for (const period of [month, week]) {
      expect(sumPaise(period.bars.map((bar) => bar.spent))).toBe(period.spent);
    }
  });

  it("[FR-12.3] five categories are listed and the rest is otherSpent", async () => {
    const { cookie, userId } = await start();
    const names = ["Food", "Transport", "Rent", "Bills", "Shopping", "Health", "Other"];
    await spend(
      userId,
      names.map((name, i) => [name, 700 - i * 100, "2027-01-01"]),
    );

    const { day } = (await getHome(cookie)).periods;

    expect(day.categories.map((c) => c.name)).toEqual(names.slice(0, 5));
    expect(day.otherSpent).toBe(300);
    expect(sumPaise([...day.categories.map((c) => c.spent), day.otherSpent])).toBe(day.spent);
    expect(amounts(day.recent)).toHaveLength(5);
  });
});

describe("GET /home periods: what counts", () => {
  it("[FR-9.17] [FR-9.19] the Trash counts nowhere, and income isn't spending", async () => {
    const { cookie, userId } = await start();
    await spend(userId, [
      ["Food", 100, "2027-01-01"],
      ["Food", 900, "2027-01-01", { deletedAt: new Date("2027-01-01") }],
      ["Salary", 5_000, "2027-01-01", { type: "income" }],
    ]);

    const { periods } = await getHome(cookie);

    for (const period of [periods.month, periods.week, periods.day]) {
      expect(period).toMatchObject({ spent: 100, otherSpent: 0 });
      expect(amounts(period.recent).sort()).toEqual([100, 5_000]);
    }
  });

  it("[FR-2.4] another user's spending is never in it", async () => {
    const mine = await start();
    const theirs = await ctx.signIn();
    await spend(theirs.userId, [["Food", 100, "2027-01-01"]]);

    const home = await getHome(mine.cookie);

    expect(home.hasTransactions).toBe(false);
    expect(home.periods.month).toMatchObject({ spent: 0, categories: [], recent: [] });
    expect(sumPaise(home.periods.week.bars.map((bar) => bar.spent))).toBe(0);
  });

  it("[FR-9.8] [FR-14.7] today and the week follow my timezone", async () => {
    // 19:00 UTC on Sunday is already Monday 4 January, 00:30, in India.
    const { cookie, userId } = await start("2027-01-03T19:00:00.000Z");
    await spend(userId, [
      ["Food", 100, "2027-01-03"],
      ["Food", 7, "2027-01-04"],
    ]);

    const { week, day } = (await getHome(cookie)).periods;

    expect(day).toMatchObject({ from: "2027-01-04", spent: 7 });
    expect(week).toMatchObject({ from: "2027-01-04", to: "2027-01-10", spent: 7 });
  });
});

describe("GET /home beside the periods", () => {
  it("[FR-12.3] hasTransactions is true when only last month has any", async () => {
    const { cookie, userId } = await start();
    await spend(userId, [["Food", 100, "2026-11-20"]]);

    const home = await getHome(cookie);

    expect(home.hasTransactions).toBe(true);
    expect(home.periods.month.spent).toBe(0);
  });

  it("[FR-12.3] the old fields are still there and unchanged, and nothing internal is sent", async () => {
    const { cookie, userId } = await start();
    await spend(userId, [["Food", 100, "2027-01-01"]]);

    const home = await getHome(cookie);

    expect(Object.keys(home).sort()).toEqual([
      "backupReminder",
      "balance",
      "billsDue",
      "hasTransactions",
      "income",
      "month",
      "overdueLending",
      "periods",
      "recent",
      "spent",
      "topCategories",
    ]);
    expect(home).toMatchObject({ month: "2027-01", spent: 100, income: 0 });
    expect(home.periods.month.categories[0]).toEqual(home.topCategories[0]);
    expect(home.periods.day.recent).toEqual(home.recent);
    expect(JSON.stringify(home)).not.toMatch(/"(userId|nameLower|idempotencyKey|_id)"/);
  });
});
