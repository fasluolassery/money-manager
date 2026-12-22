import { RULE_MESSAGES } from "@money-manager/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../../clock.js";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildObjectId, buildTransactionDocument } from "../../test-support/builders.js";
import { defaultCategoryId, transactionRequests } from "../../test-support/transaction-requests.js";

// Far in the future, so MongoDB's TTL monitor, which runs on the real clock, never empties
// the Trash in the middle of a test (FR-9.27).
const NOW = "2099-11-24T10:00:00.000Z";
const TODAY = "2099-11-24";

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

/** A signed-in user with one saved ₹125.50 Food expense. */
async function signInWithExpense() {
  const user = await ctx.signIn();
  const food = await defaultCategoryId(ctx.db.db, user.userId, "Food");
  const res = await api().create(user.cookie, {
    type: "expense",
    amount: 12550,
    categoryId: food,
    date: TODAY,
    payee: "Cafe",
  });
  expect(res.status).toBe(201);
  return { ...user, saved: res.body.data, id: res.body.data.id as string };
}

describe("DELETE /transactions/:id", () => {
  it("[FR-9.25] [D-15] moves a transaction to the Trash: gone from the list, shown in the Trash", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().moveToTrash(cookie, id, { version: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id, deletedAt: NOW, version: 2 });
    expect(res.text).not.toMatch(/userId|_id|idempotencyKey/);
    expect((await api().list(cookie)).body.data.items).toEqual([]);
    expect((await api().get(cookie, id)).status).toBe(404);
    const trash = await api().trash(cookie);
    expect(trash.body.data.items.map((item: { id: string }) => item.id)).toEqual([id]);
  });

  it("[FR-9.25] [FR-9.10] rejects a stale version with 409 and leaves the transaction in the list", async () => {
    const { cookie, id } = await signInWithExpense();
    await api().update(cookie, id, { version: 1, amount: 100 });

    const res = await api().moveToTrash(cookie, id, { version: 1 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("STALE_RECORD");
    expect((await api().get(cookie, id)).status).toBe(200);
  });

  it("[FR-9.25] refuses to trash a bill or lending transaction with 422", async () => {
    const { cookie, userId } = await ctx.signIn();
    for (const kind of ["bill", "lending"] as const) {
      const { insertedId } = await transactions().insertOne(
        buildTransactionDocument({ userId, source: { kind } }),
      );

      const res = await api().moveToTrash(cookie, insertedId.toHexString(), { version: 1 });

      expect(res.status, kind).toBe(422);
      expect(res.body.error.message).toBe(RULE_MESSAGES.transactionNotManual);
    }
  });

  it("[FR-9.9] answers 404 for another user's transaction and leaves it alone", async () => {
    const alice = await signInWithExpense();
    const bob = await ctx.signIn();

    const res = await api().moveToTrash(bob.cookie, alice.id, { version: 1 });

    expect(res.status).toBe(404);
    expect((await api().get(alice.cookie, alice.id)).status).toBe(200);
  });
});

describe("POST /transactions/:id/restore", () => {
  it("[FR-9.26] brings a trashed transaction back unchanged", async () => {
    const { cookie, id, saved } = await signInWithExpense();
    await api().moveToTrash(cookie, id, { version: 1 });

    const res = await api().restore(cookie, id, { version: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ ...saved, version: 3 });
    expect((await api().list(cookie)).body.data.items).toEqual([res.body.data]);
    expect((await api().trash(cookie)).body.data.items).toEqual([]);
  });

  it("[FR-9.26] refuses a transaction that isn't in the Trash with 422", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().restore(cookie, id, { version: 1 });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.transactionNotInTrash);
  });

  it("[FR-9.26] [FR-9.10] rejects a stale version with 409 and keeps it in the Trash", async () => {
    const { cookie, id } = await signInWithExpense();
    await api().moveToTrash(cookie, id, { version: 1 });

    const res = await api().restore(cookie, id, { version: 1 });

    expect(res.status).toBe(409);
    expect((await api().trash(cookie)).body.data.items).toHaveLength(1);
  });

  it("[FR-9.9] answers 404 for another user's trashed transaction", async () => {
    const alice = await signInWithExpense();
    const bob = await ctx.signIn();
    await api().moveToTrash(alice.cookie, alice.id, { version: 1 });

    const res = await api().restore(bob.cookie, alice.id, { version: 2 });

    expect(res.status).toBe(404);
    expect((await api().trash(alice.cookie)).body.data.items).toHaveLength(1);
  });
});

describe("DELETE /transactions/:id/permanent", () => {
  it("[FR-9.26] deletes a trashed transaction for good", async () => {
    const { cookie, id } = await signInWithExpense();
    await api().moveToTrash(cookie, id, { version: 1 });

    const res = await api().deletePermanently(cookie, id, { version: 2 });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id });
    expect(await transactions().countDocuments()).toBe(0);
    expect((await api().trash(cookie)).body.data.items).toEqual([]);
  });

  it("[FR-9.26] refuses a transaction that isn't in the Trash with 422 and keeps it", async () => {
    const { cookie, id } = await signInWithExpense();

    const res = await api().deletePermanently(cookie, id, { version: 1 });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.transactionNotInTrash);
    expect(await transactions().countDocuments()).toBe(1);
  });

  it("[FR-9.26] [FR-9.10] rejects a stale version with 409 and deletes nothing", async () => {
    const { cookie, id } = await signInWithExpense();
    await api().moveToTrash(cookie, id, { version: 1 });

    const res = await api().deletePermanently(cookie, id, { version: 1 });

    expect(res.status).toBe(409);
    expect(await transactions().countDocuments()).toBe(1);
  });

  it("[FR-9.9] answers 404 for another user's trashed transaction and deletes nothing", async () => {
    const alice = await signInWithExpense();
    const bob = await ctx.signIn();
    await api().moveToTrash(alice.cookie, alice.id, { version: 1 });

    const res = await api().deletePermanently(bob.cookie, alice.id, { version: 2 });

    expect(res.status).toBe(404);
    expect(await transactions().countDocuments()).toBe(1);
  });
});

describe("GET /transactions/trash", () => {
  it("[FR-9.26] lists the newest deletion first, in pages, with no duplicates or gaps", async () => {
    const { cookie, userId } = await ctx.signIn();
    const documents = Array.from({ length: 7 }, (_, index) =>
      buildTransactionDocument({
        userId,
        deletedAt: new Date(Date.UTC(2099, 10, 20, 10, index % 3)),
      }),
    );
    const { insertedIds } = await transactions().insertMany(documents);

    const pages = [];
    let cursor: string | undefined;
    do {
      const query: Record<string, string> = { limit: "3", ...(cursor && { cursor }) };
      const res = await api().trash(cookie, query);
      expect(res.status).toBe(200);
      pages.push(res.body.data.items);
      cursor = res.body.data.nextCursor ?? undefined;
    } while (cursor !== undefined);

    expect(pages.map((page) => page.length)).toEqual([3, 3, 1]);
    const items = pages.flat() as { id: string; deletedAt: string }[];
    expect(items.map((item) => item.id).sort()).toEqual(
      Object.values(insertedIds)
        .map((id) => id.toHexString())
        .sort(),
    );
    const times = items.map((item) => item.deletedAt);
    expect(times).toEqual([...times].sort().reverse());
  });

  it("[FR-9.9] shows only the signed-in user's Trash", async () => {
    const alice = await ctx.signIn();
    const bob = await ctx.signIn();
    await transactions().insertOne(
      buildTransactionDocument({ userId: alice.userId, deletedAt: new Date(NOW) }),
    );

    const res = await api().trash(bob.cookie);

    expect(res.body.data).toEqual({ items: [], nextCursor: null });
  });

  it("rejects a transactions-list cursor and a made-up one with 400", async () => {
    const { cookie } = await ctx.signIn();
    expect((await api().trash(cookie, { cursor: "not-a-cursor" })).status).toBe(400);
    expect((await api().trash(cookie, { cursor: buildObjectId().toHexString() })).status).toBe(400);
  });
});
