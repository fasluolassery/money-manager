import { ERROR_MESSAGES, VALIDATION_MESSAGES } from "@money-manager/shared";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { seedDevData } from "../../seed/seed.service.js";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import { fixedClock } from "../../test-support/clock.js";
import { APP_COLLECTIONS } from "./account.repository.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

afterEach(async () => {
  await ctx.close();
});

const start = async (overrides = {}) => {
  ctx = await createAuthTestContext(overrides, undefined, { clock: fixedClock(NOW) });
};

const deleteAccount = (cookie: string, confirmation: string) =>
  request(ctx.app)
    .delete("/api/v1/me")
    .set("Cookie", cookie)
    .set("Origin", new URL(ctx.config.APP_URL).origin)
    .send({ confirmation });

/** A signed-in user with the sample data and a paid bill, so every collection has some. */
async function userWithData(name: string) {
  const user = await ctx.signIn();
  await seedDevData(ctx.container.cradle, {
    userId: user.userId,
    name,
    email: `${name}@example.com`,
  });
  const bills = billRequests(ctx.app, ctx.config.APP_URL);
  const [bill] = (await bills.list(user.cookie)).body.data;
  const paid = await bills.act(user.cookie, bill.id, "pay", {
    version: bill.version,
    amount: bill.amount,
  });
  expect(paid.status).toBe(200);
  return user;
}

/** How many documents the user has in each app collection. */
async function counts(userId: string) {
  const entries = await Promise.all(
    APP_COLLECTIONS.map(
      async (name) => [name, await ctx.db.db.collection(name).countDocuments({ userId })] as const,
    ),
  );
  return Object.fromEntries(entries);
}

/** Better Auth's user document; the tests check it's found before relying on it being gone. */
const authUser = (userId: string) =>
  ctx.db.db.collection("user").findOne({ $or: [{ _id: userId as never }, { id: userId }] });

describe("DELETE /me: the confirmation", () => {
  it("[FR-10.12] a wrong phrase returns 400 and deletes nothing", async () => {
    await start();
    const user = await userWithData("owner");
    const before = await counts(user.userId);

    const res = await deleteAccount(user.cookie, "delete my acount");

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: "VALIDATION_ERROR",
      details: [{ field: "confirmation", message: VALIDATION_MESSAGES.deleteAccountPhrase }],
    });
    expect(await counts(user.userId)).toEqual(before);
    expect(await authUser(user.userId)).not.toBeNull();
    expect((await request(ctx.app).get("/api/v1/me").set("Cookie", user.cookie)).status).toBe(200);
  });

  it("[FR-10.10] allows the hourly number of attempts per user, then answers 429", async () => {
    await start({ RATE_LIMIT_DELETE_ACCOUNT: 2 });
    const user = await ctx.signIn();

    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) statuses.push((await deleteAccount(user.cookie, "no")).status);

    expect(statuses).toEqual([400, 400, 429]);
    const limited = await deleteAccount(user.cookie, "delete my account");
    expect(limited.body.error).toMatchObject({
      code: "RATE_LIMITED",
      message: ERROR_MESSAGES.RATE_LIMITED,
    });
  });
});

describe("DELETE /me: the deletion", () => {
  it("[FR-10.12] [D-02] leaves no document with the user's id and ends the session", async () => {
    await start();
    const user = await userWithData("owner");
    const before = await counts(user.userId);
    expect(Object.values(before).every((count) => count > 0)).toBe(true);
    expect(await authUser(user.userId)).not.toBeNull();

    const res = await deleteAccount(user.cookie, "delete my account");

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { deleted: true } });
    expect(Object.values(await counts(user.userId))).toEqual(APP_COLLECTIONS.map(() => 0));
    expect(await authUser(user.userId)).toBeNull();
    const sessions = ctx.db.db.collection("session");
    expect(await sessions.countDocuments({ token: user.sessionToken })).toBe(0);
    expect((await request(ctx.app).get("/api/v1/me").set("Cookie", user.cookie)).status).toBe(401);
  });

  it("[FR-10.12] leaves another user's data and session untouched", async () => {
    await start();
    const other = await userWithData("other");
    const user = await userWithData("owner");
    const otherBefore = await counts(other.userId);

    await deleteAccount(user.cookie, "delete my account");

    expect(await counts(other.userId)).toEqual(otherBefore);
    expect(await authUser(other.userId)).not.toBeNull();
    expect((await request(ctx.app).get("/api/v1/me").set("Cookie", other.cookie)).status).toBe(200);
  });

  it("[FR-10.12] a retry after the account is gone answers 401, not an error", async () => {
    await start();
    const user = await ctx.signIn();
    await deleteAccount(user.cookie, "delete my account");

    const again = await deleteAccount(user.cookie, "delete my account");

    expect(again.status).toBe(401);
  });
});
