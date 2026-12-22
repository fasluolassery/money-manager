import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../test-support/auth-app.js";
import { fixedClock } from "../test-support/clock.js";
import { findSeedUser } from "./seed.repository.js";
import { seedDevData } from "./seed.service.js";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, {
    clock: fixedClock("2026-12-22T06:00:00.000Z"),
  });
});

afterEach(async () => {
  await ctx.close();
});

const snapshot = async (userId: string) => {
  const categories = await ctx.db.db.collection("categories").find({ userId }).toArray();
  const nameOf = new Map(categories.map((c) => [c._id.toHexString(), c.name]));
  const transactions = await ctx.db.db
    .collection("transactions")
    .find({ userId }, { sort: { date: 1, amount: 1, payee: 1 } })
    .toArray();
  const bills = await ctx.db.db.collection("bills").find({ userId }).sort({ name: 1 }).toArray();
  const lending = await ctx.db.db
    .collection("lendingRecords")
    .find({ userId })
    .sort({ person: 1 })
    .toArray();
  const goals = await ctx.db.db.collection("goals").find({ userId }).sort({ name: 1 }).toArray();
  return {
    goals: goals.map((g) => [
      g.name,
      g.targetAmount,
      g.contributions.length,
      g.completedAt !== null,
    ]),
    lending: lending.map((r) => [r.person, r.direction, r.amount, r.date, r.dueDate]),
    bills: bills.map((b) => [b.name, b.nextDueDate, nameOf.get(b.categoryId.toHexString())]),
    categories: categories.map((c) => c.name).sort(),
    transactions: transactions.map((t) => [
      t.date,
      t.type,
      t.amount,
      t.payee,
      t.note,
      nameOf.get(t.categoryId.toHexString()),
    ]),
  };
};

describe("seedDevData", () => {
  it("gives the same data when run twice, with no duplicates", async () => {
    const { userId, cookie } = await ctx.signIn();
    const user = await findSeedUser(ctx.db.db);
    expect(user?.userId).toBe(userId);
    if (user === null) return;

    const created = await seedDevData(ctx.container.cradle, user);
    const first = await snapshot(userId);
    await seedDevData(ctx.container.cradle, user);
    const second = await snapshot(userId);

    expect(second).toEqual(first);
    expect(first.transactions).toHaveLength(created);
    expect(first.categories).toHaveLength(11);
    expect(first.bills).toHaveLength(4);
    expect(first.lending).toHaveLength(3);
    expect(first.goals).toEqual([
      ["Emergency fund", 1_000_000, 2, true],
      ["Goa trip", 2_000_000, 2, false],
      ["New laptop", 8_000_000, 1, false],
    ]);
    const me = await ctx.container.cradle.usersService.getMe(userId, user);
    expect(me).toMatchObject({ openingBalance: 2_500_000, openingBalanceDate: "2026-09-01" });
    expect(cookie).toBeTruthy();
  });

  it("fills several pages of the transaction list", async () => {
    const { cookie } = await ctx.signIn();
    const user = await findSeedUser(ctx.db.db);
    if (user === null) throw new Error("no user");
    await seedDevData(ctx.container.cradle, user);

    const res = await import("supertest").then(({ default: request }) =>
      request(ctx.app).get("/api/v1/transactions").query({ limit: "50" }).set("Cookie", cookie),
    );

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(50);
    expect(res.body.data.nextCursor).not.toBeNull();
  });

  it("picks the user by email when there is more than one", async () => {
    await ctx.signIn();
    await ctx.signIn();
    expect(await findSeedUser(ctx.db.db)).toBeNull();
    const [someone] = await ctx.db.db.collection("user").find().toArray();
    const chosen = await findSeedUser(ctx.db.db, someone?.email);
    expect(chosen?.userId).toBe(String(someone?._id));
  });
});
