import { randomUUID } from "node:crypto";
import { CONFLICT_MESSAGES, VALIDATION_MESSAGES as M, RULE_MESSAGES } from "@money-manager/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { fixedClock } from "../../test-support/clock.js";
import { categoryRequests, defaultCategoryId } from "../../test-support/transaction-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const api = () => categoryRequests(ctx.app, ctx.config.APP_URL);
const categories = () => ctx.db.db.collection("categories");
const GROCERIES = { name: "Groceries", icon: "basket", colour: "green", type: "expense" };

describe("GET /categories", () => {
  it("[FR-5.2] returns the user's categories, Lending last, with nothing internal", async () => {
    const { cookie } = await ctx.signIn();

    const res = await api().list(cookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(11);
    expect(res.body.data.at(-1)).toMatchObject({ name: "Lending", type: "both", builtIn: true });
    expect(Object.keys(res.body.data[0]).sort()).toEqual(
      ["builtIn", "colour", "icon", "id", "name", "type", "version"].sort(),
    );
    expect(res.text).not.toMatch(/userId|_id|nameLower|idempotencyKey/);
  });

  it("[FR-9.9] lists only the signed-in user's categories", async () => {
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    await api().create(alice.cookie, GROCERIES);

    const res = await api().list(bob.cookie);

    expect(res.body.data.map((c: { name: string }) => c.name)).not.toContain("Groceries");
  });
});

describe("POST /categories", () => {
  it("[FR-5.5] [FR-5.3] creates a category with its icon and colour and returns 201", async () => {
    const { cookie } = await ctx.signIn();

    const res = await api().create(cookie, GROCERIES);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ ...GROCERIES, builtIn: false, version: 1 });
  });

  it('[FR-5.6] refuses "food" when "Food" exists with 409', async () => {
    const { cookie } = await ctx.signIn();

    const res = await api().create(cookie, { ...GROCERIES, name: "food" });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: "CONFLICT",
      message: CONFLICT_MESSAGES.categoryName,
    });
  });

  it("[FR-9.5] [FR-5.6] treats Café typed two ways as the same name", async () => {
    const { cookie } = await ctx.signIn();

    const first = await api().create(cookie, { ...GROCERIES, name: "Caf\u00e9" });
    const second = await api().create(cookie, { ...GROCERIES, name: "Cafe\u0301" });

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
  });

  it("[FR-5.3] rejects an icon or colour that isn't in the list with 400", async () => {
    const { cookie } = await ctx.signIn();
    for (const icon of ["", "rocket", "🍔"]) {
      const res = await api().create(cookie, { ...GROCERIES, icon });
      expect(res.status, icon).toBe(400);
      expect(res.body.error.details).toEqual([{ field: "icon", message: M.icon }]);
    }
    const res = await api().create(cookie, { ...GROCERIES, colour: "#ff0000" });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([{ field: "colour", message: M.colour }]);
  });

  it("[FR-5.5] returns the first category with 200 when the same idempotencyKey is retried", async () => {
    const { cookie, userId } = await ctx.signIn();
    const idempotencyKey = randomUUID();

    const first = await api().create(cookie, { ...GROCERIES, idempotencyKey });
    const retry = await api().create(cookie, { ...GROCERIES, idempotencyKey });

    expect(first.status).toBe(201);
    expect(retry.status).toBe(200);
    expect(retry.body.data).toEqual(first.body.data);
    expect(await categories().countDocuments({ userId })).toBe(12);
  });
});

describe("PATCH /categories/:id", () => {
  it("[FR-5.5] [FR-5.3] renames a category and changes its icon and colour", async () => {
    const { cookie, userId } = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, userId, "Food");
    const changes = { name: "Eating out", icon: "cutlery", colour: "amber" };

    const res = await api().update(cookie, food, { version: 1, ...changes });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ ...changes, version: 2 });
  });

  it("[FR-5.6] refuses a name the user already has with 409", async () => {
    const { cookie, userId } = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, userId, "Food");

    const res = await api().update(cookie, food, { version: 1, name: "RENT" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("CONFLICT");
  });

  it("[FR-8.9] refuses to rename or retype Lending, but lets its icon and colour change", async () => {
    const { cookie, userId } = await ctx.signIn();
    const lending = await defaultCategoryId(ctx.db.db, userId, "Lending");

    const rename = await api().update(cookie, lending, { version: 1, name: "Loans" });
    const retype = await api().update(cookie, lending, { version: 1, type: "expense" });
    const look = await api().update(cookie, lending, {
      version: 1,
      icon: "coins",
      colour: "amber",
    });

    for (const res of [rename, retype]) {
      expect(res.status).toBe(422);
      expect(res.body.error.message).toBe(RULE_MESSAGES.lendingCategoryLocked);
    }
    expect(look.status).toBe(200);
    expect(look.body.data).toMatchObject({ name: "Lending", icon: "coins", colour: "amber" });
  });

  it("[FR-9.10] rejects a stale version with 409 STALE_RECORD and changes nothing", async () => {
    const { cookie, userId } = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, userId, "Food");
    await api().update(cookie, food, { version: 1, icon: "cutlery", colour: "teal" });

    const res = await api().update(cookie, food, { version: 1, name: "Meals" });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STALE_RECORD");
    expect(await categories().findOne({ userId, name: "Food" })).toMatchObject({
      icon: "cutlery",
      colour: "teal",
    });
  });

  it("[FR-9.9] answers 404 for another user's category and leaves it unchanged", async () => {
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, alice.userId, "Food");

    const res = await api().update(bob.cookie, food, { version: 1, name: "Mine" });

    expect(res.status).toBe(404);
    expect(await categories().findOne({ userId: alice.userId, name: "Food" })).not.toBeNull();
  });
});
