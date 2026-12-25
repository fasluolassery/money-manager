import { RULE_MESSAGES } from "@money-manager/shared";
import { asValue } from "awilix";
import { afterEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import { buildObjectId, buildTransactionDocument } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { categoryRequests, defaultCategoryId } from "../../test-support/transaction-requests.js";
import { createCategoriesRepository } from "./categories.repository.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

async function start(options: Parameters<typeof createAuthTestContext>[2] = {}) {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW), ...options });
}

afterEach(async () => {
  await ctx.close();
});

const api = () => categoryRequests(ctx.app, ctx.config.APP_URL);
const categories = () => ctx.db.db.collection("categories");
const transactions = () => ctx.db.db.collection("transactions");

/** A user whose Food category has two transactions, one of them in the Trash. */
async function signInWithFoodInUse() {
  const user = await ctx.signIn();
  const food = await defaultCategoryId(ctx.db.db, user.userId, "Food");
  const other = await defaultCategoryId(ctx.db.db, user.userId, "Other");
  const categoryId = buildObjectId({ hex: food });
  await transactions().insertMany([
    buildTransactionDocument({ userId: user.userId, categoryId }),
    // A deletion time in the future, so the real-clock TTL monitor never removes it mid-test.
    buildTransactionDocument({
      userId: user.userId,
      categoryId,
      deletedAt: new Date("2099-01-01"),
    }),
  ]);
  return { ...user, food, other };
}

const inCategory = (id: string) =>
  transactions().countDocuments({ categoryId: buildObjectId({ hex: id }) });

describe("category type changes", () => {
  it("[FR-5.7] changes the type of a category with no transactions", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, userId, "Food");

    const res = await api().update(cookie, food, { version: 1, type: "income" });

    expect(res.status).toBe(200);
    expect(res.body.data.type).toBe("income");
  });

  it("[FR-5.7] refuses to change the type once a transaction uses it, even a trashed one", async () => {
    await start();
    const { cookie, food } = await signInWithFoodInUse();

    const res = await api().update(cookie, food, { version: 1, type: "income" });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.categoryTypeLocked);
  });

  it("[FR-5.7] refuses to change the type of a category only a bill uses", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const rent = await defaultCategoryId(ctx.db.db, userId, "Rent");
    const bill = { name: "Rent", amount: 900_000, categoryId: rent, nextDueDate: "2026-12-01" };
    await billRequests(ctx.app, ctx.config.APP_URL).create(cookie, bill);

    const res = await api().update(cookie, rent, { version: 1, type: "income" });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.categoryTypeLocked);
  });
});

describe("DELETE /categories/:id", () => {
  it("[FR-5.5] deletes an unused category", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const rent = await defaultCategoryId(ctx.db.db, userId, "Rent");

    const res = await api().remove(cookie, rent, { version: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id: rent });
    expect(await categories().findOne({ userId, name: "Rent" })).toBeNull();
  });

  it("[FR-5.8] refuses to delete a used category without moveToCategoryId", async () => {
    await start();
    const { cookie, food } = await signInWithFoodInUse();

    const res = await api().remove(cookie, food, { version: 1 });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.moveTargetRequired);
    expect(await inCategory(food)).toBe(2);
  });

  it("[FR-5.8] moves every transaction, trashed ones too, then deletes the category", async () => {
    await start();
    const { cookie, userId, food, other } = await signInWithFoodInUse();

    const res = await api().remove(cookie, food, { version: 1, moveToCategoryId: other });

    expect(res.status).toBe(200);
    expect(await inCategory(food)).toBe(0);
    expect(await inCategory(other)).toBe(2);
    expect(await transactions().countDocuments({ version: 2 })).toBe(2);
    expect(await categories().findOne({ userId, name: "Food" })).toBeNull();
  });
});

describe("DELETE /categories/:id: refusals and rollback", () => {
  it("[FR-5.8] refuses a target of the other type, Lending, or the category itself", async () => {
    await start();
    const { cookie, userId, food } = await signInWithFoodInUse();
    const salary = await defaultCategoryId(ctx.db.db, userId, "Salary");
    const lending = await defaultCategoryId(ctx.db.db, userId, "Lending");
    const cases = [
      [salary, RULE_MESSAGES.moveTargetType],
      [lending, RULE_MESSAGES.moveTargetType],
      [food, RULE_MESSAGES.moveTargetSame],
    ] as const;

    for (const [moveToCategoryId, message] of cases) {
      const res = await api().remove(cookie, food, { version: 1, moveToCategoryId });
      expect(res.status, message).toBe(422);
      expect(res.body.error.message).toBe(message);
    }
    expect(await inCategory(food)).toBe(2);
  });

  it("[FR-8.9] refuses to delete Lending", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const lending = await defaultCategoryId(ctx.db.db, userId, "Lending");

    const res = await api().remove(cookie, lending, { version: 1 });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.lendingCategoryLocked);
  });

  it("[FR-9.10] rejects a stale version with 409 and moves nothing", async () => {
    await start();
    const { cookie, food, other } = await signInWithFoodInUse();
    await api().update(cookie, food, { version: 1, icon: "cutlery", colour: "teal" });

    const res = await api().remove(cookie, food, { version: 1, moveToCategoryId: other });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STALE_RECORD");
    expect(await inCategory(food)).toBe(2);
  });

  it("[FR-5.8] rolls the move back when deleting the category fails", async () => {
    await start({
      register: (container, db) => {
        const real = createCategoriesRepository({ db: db.db });
        const failing = {
          ...real,
          deleteCategory: async () => {
            throw new Error("Simulated failure after the move");
          },
        };
        container.register({ categoriesRepository: asValue(failing) });
      },
    });
    const { cookie, userId, food, other } = await signInWithFoodInUse();

    const res = await api().remove(cookie, food, { version: 1, moveToCategoryId: other });

    expect(res.status).toBe(500);
    expect(await inCategory(food)).toBe(2);
    expect(await inCategory(other)).toBe(0);
    expect(await categories().findOne({ userId, name: "Food" })).not.toBeNull();
  });
});

describe("category isolation", () => {
  it("[FR-9.9] answers 404 when deleting another user's category", async () => {
    await start();
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, alice.userId, "Food");

    const res = await api().remove(bob.cookie, food, { version: 1 });

    expect(res.status).toBe(404);
    expect(await categories().findOne({ userId: alice.userId, name: "Food" })).not.toBeNull();
  });

  it("[FR-9.9] refuses to move transactions into another user's category", async () => {
    await start();
    const alice = await ctx.signIn();
    const bob = await signInWithFoodInUse();
    const aliceOther = await defaultCategoryId(ctx.db.db, alice.userId, "Other");

    const res = await api().remove(bob.cookie, bob.food, {
      version: 1,
      moveToCategoryId: aliceOther,
    });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.categoryNotFound);
    expect(await inCategory(bob.food)).toBe(2);
    expect(await inCategory(aliceOther)).toBe(0);
  });
});
