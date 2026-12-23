import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../test-support/auth-app.js";

let ctx: AuthTestContext;

afterEach(async () => {
  await ctx.close();
});

/** The cookies a response sets, ready for a `Cookie` request header. */
const cookieHeader = (res: request.Response) =>
  ([] as string[])
    .concat(res.headers["set-cookie"] ?? [])
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

describe("POST /api/test/sign-in (end-to-end tests only)", () => {
  it("[FR-3.4] signs in as the test user, onboarded, when E2E_AUTH is on", async () => {
    ctx = await createAuthTestContext({ E2E_AUTH: true });

    const res = await request(ctx.app).post("/api/test/sign-in");

    expect(res.status).toBe(204);
    const me = await request(ctx.app).get("/api/v1/me").set("Cookie", cookieHeader(res));
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ email: "e2e@example.com" });
    expect(me.body.data.onboardedAt).not.toBeNull();
  });

  it("[FR-3.4] signs in as the same user each time", async () => {
    ctx = await createAuthTestContext({ E2E_AUTH: true });

    await request(ctx.app).post("/api/test/sign-in");
    await request(ctx.app).post("/api/test/sign-in");

    expect(await ctx.db.db.collection("user").countDocuments({ email: "e2e@example.com" })).toBe(1);
  });

  it("[FR-3.4] answers 404 when E2E_AUTH isn't set", async () => {
    ctx = await createAuthTestContext();

    const res = await request(ctx.app).post("/api/test/sign-in");

    expect(res.status).toBe(404);
    expect(res.headers["set-cookie"]).toBeUndefined();
  });
});
