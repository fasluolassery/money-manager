import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../test-support/auth-app.js";

let ctx: AuthTestContext;

// Better Auth's Origin check on, as in production.
beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { authOriginCheck: true });
});

afterEach(async () => {
  await ctx.close();
});

const getMe = (cookie: string) => request(ctx.app).get("/api/v1/me").set("Cookie", cookie);
const revokeSessions = (cookie: string) =>
  request(ctx.app)
    .post("/api/auth/revoke-sessions")
    .set("Cookie", cookie)
    .set("Origin", new URL(ctx.config.APP_URL).origin)
    .send({});

describe("log out of all devices (Better Auth's revoke-sessions)", () => {
  it("[FR-10.9] [D-41] ends every session of the user: both get 401 on their next request", async () => {
    const phone = await ctx.signIn();
    const laptop = await ctx.signInAgain(phone.userId);
    expect((await getMe(phone.cookie)).status).toBe(200);
    expect((await getMe(laptop.cookie)).status).toBe(200);

    const res = await revokeSessions(phone.cookie);

    expect(res.status).toBe(200);
    expect((await getMe(phone.cookie)).status).toBe(401);
    expect((await getMe(laptop.cookie)).status).toBe(401);
    const sessions = ctx.db.db.collection("session");
    const tokens = [phone.sessionToken, laptop.sessionToken];
    expect(await sessions.countDocuments({ token: { $in: tokens } })).toBe(0);
  });

  it("[FR-10.9] leaves other users signed in", async () => {
    const user = await ctx.signIn();
    const someoneElse = await ctx.signIn();

    await revokeSessions(user.cookie);

    expect((await getMe(someoneElse.cookie)).status).toBe(200);
  });

  it("[FR-10.9] refuses a request from another site", async () => {
    const user = await ctx.signIn();

    const res = await request(ctx.app)
      .post("/api/auth/revoke-sessions")
      .set("Cookie", user.cookie)
      .set("Origin", "https://evil.example")
      .send({});

    expect(res.status).toBe(403);
    expect((await getMe(user.cookie)).status).toBe(200);
  });
});
