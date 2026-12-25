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

/** Inserts `count` transactions over 20 days, several per day, and returns their ids. */
async function insertTransactions(userId: string, categoryId: string, count: number) {
  const documents = Array.from({ length: count }, (_, index) =>
    buildTransactionDocument({
      userId,
      categoryId: buildObjectId({ hex: categoryId }),
      date: `2026-11-${String((index % 20) + 1).padStart(2, "0")}`,
      amount: index + 1,
    }),
  );
  const { insertedIds } = await transactions().insertMany(documents);
  return Object.values(insertedIds).map((id) => id.toHexString());
}

describe("two devices", () => {
  it("[FR-2.2] [FR-10.1] what one device saves or deletes, the other sees", async () => {
    const phone = await ctx.signIn();
    const laptop = await ctx.signInAgain(phone.userId);
    const categoryId = await defaultCategoryId(ctx.db.db, phone.userId, "Food");
    const coffee = { type: "expense", amount: 12_000, categoryId, date: TODAY, payee: "Cafe" };

    const saved = (await api().create(phone.cookie, coffee)).body.data;
    expect((await api().get(laptop.cookie, saved.id)).body.data).toEqual(saved);

    await api().moveToTrash(laptop.cookie, saved.id, { version: saved.version }).expect(200);
    await api().get(phone.cookie, saved.id).expect(404);
  });
});

describe("GET /transactions", () => {
  it("[FR-5.1] returns 120 transactions in exactly 3 pages, newest first, with no duplicates or gaps", async () => {
    const { cookie, userId } = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, userId, "Food");
    const ids = await insertTransactions(userId, food, 120);

    const first = await api().list(cookie);
    // A new transaction between pages must not shift or repeat anything (DESIGN 6.3).
    const added = await api().create(cookie, {
      type: "expense",
      amount: 100,
      categoryId: food,
      date: TODAY,
    });
    expect(added.status).toBe(201);
    const second = await api().list(cookie, { cursor: first.body.data.nextCursor });
    const third = await api().list(cookie, { cursor: second.body.data.nextCursor });

    const pages = [first, second, third].map((res) => res.body.data);
    expect(pages.map((page) => page.items.length)).toEqual([50, 50, 20]);
    expect(pages[2].nextCursor).toBeNull();
    const seen = pages.flatMap((page) => page.items.map((item: { id: string }) => item.id));
    expect(new Set(seen).size).toBe(120);
    expect([...seen].sort()).toEqual([...ids].sort());
    const dates = pages.flatMap((page) => page.items.map((item: { date: string }) => item.date));
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("[FR-5.1] honours a smaller page size and returns a null cursor on the last page", async () => {
    const { cookie, userId } = await ctx.signIn();
    const food = await defaultCategoryId(ctx.db.db, userId, "Food");
    await insertTransactions(userId, food, 3);

    const page = await api().list(cookie, { limit: "2" });
    const last = await api().list(cookie, { limit: "2", cursor: page.body.data.nextCursor });

    expect(page.body.data.items).toHaveLength(2);
    expect(last.body.data.items).toHaveLength(1);
    expect(last.body.data.nextCursor).toBeNull();
  });

  it("[FR-9.25] leaves trashed transactions out of the list", async () => {
    const { cookie, userId } = await ctx.signIn();
    await transactions().insertMany([
      buildTransactionDocument({ userId, note: "kept" }),
      buildTransactionDocument({ userId, note: "trashed", deletedAt: new Date(NOW) }),
    ]);

    const res = await api().list(cookie);

    expect(res.body.data.items.map((item: { note: string }) => item.note)).toEqual(["kept"]);
  });

  it("rejects a page size over 100, a made-up cursor and an unknown parameter with 400", async () => {
    const { cookie } = await ctx.signIn();

    expect((await api().list(cookie, { limit: "101" })).status).toBe(400);
    expect((await api().list(cookie, { cursor: "not-a-cursor" })).status).toBe(400);
    // `from` is a filter now (FR-5.10); a parameter the list doesn't know is still refused.
    expect((await api().list(cookie, { sort: "amount" })).status).toBe(400);
  });

  it("[FR-9.9] lists only the signed-in user's transactions", async () => {
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    await transactions().insertOne(buildTransactionDocument({ userId: alice.userId }));

    const res = await api().list(bob.cookie);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ items: [], nextCursor: null });
  });
});

describe("GET /transactions/:id", () => {
  it("[FR-5.1] returns one transaction", async () => {
    const { cookie, userId } = await ctx.signIn();
    const { insertedId } = await transactions().insertOne(
      buildTransactionDocument({ userId, payee: "Cafe" }),
    );

    const res = await api().get(cookie, insertedId.toHexString());

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: insertedId.toHexString(), payee: "Cafe" });
    expect(res.text).not.toMatch(/userId|_id|idempotencyKey|deletedAt/);
  });

  it("[FR-9.9] answers 404 for another user's transaction, a trashed one and a missing one", async () => {
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    const { insertedIds } = await transactions().insertMany([
      buildTransactionDocument({ userId: alice.userId }),
      buildTransactionDocument({ userId: bob.userId, deletedAt: new Date(NOW) }),
    ]);

    for (const id of [...Object.values(insertedIds), buildObjectId()]) {
      const res = await api().get(bob.cookie, id.toHexString());
      expect(res.status, id.toHexString()).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
    }
  });

  it("answers 400 for an id that isn't an id", async () => {
    const { cookie } = await ctx.signIn();
    expect((await api().get(cookie, "abc")).status).toBe(400);
  });
});
