import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { fixedClock } from "../../test-support/clock.js";
import { lendingRequests } from "../../test-support/lending-requests.js";

// 15:30 on 24 Nov 2026 in India.
const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const lending = () => lendingRequests(ctx.app, ctx.config.APP_URL);
const overdueLending = async (cookie: string) =>
  (await request(ctx.app).get("/api/v1/home").set("Cookie", cookie)).body.data.overdueLending;

async function addRecord(cookie: string, person: string, dueDate: string | null) {
  const body = { person, amount: 200_000, date: "2026-11-01", dueDate };
  return (await lending().create(cookie, body)).body.data;
}

describe("GET /home overdue lending", () => {
  it("[FR-12.3] [FR-8.7] lists records past their due date, longest overdue first", async () => {
    const { cookie } = await ctx.signIn();
    await addRecord(cookie, "Due today", "2026-11-24");
    await addRecord(cookie, "Late by a day", "2026-11-23");
    await addRecord(cookie, "No due date", null);
    await addRecord(cookie, "Late by a week", "2026-11-17");

    const overdue = await overdueLending(cookie);

    expect(overdue.map((r: { person: string }) => r.person)).toEqual([
      "Late by a week",
      "Late by a day",
    ]);
    expect(overdue[0]).toMatchObject({ status: "overdue", remaining: 200_000 });
    expect(overdue[0]).not.toHaveProperty("userId");
    expect(overdue[0]).not.toHaveProperty("idempotencyKey");
  });

  it("[FR-8.7] [FR-8.6] a settled record isn't listed, however late", async () => {
    const { cookie } = await ctx.signIn();
    const record = await addRecord(cookie, "Rahul", "2026-11-10");

    await lending().repay(cookie, record.id, { version: 1, amount: 200_000, date: "2026-11-20" });

    expect(await overdueLending(cookie)).toEqual([]);
  });

  it("[FR-12.3] shows only the user's own records", async () => {
    const alice = await ctx.signIn();
    await addRecord(alice.cookie, "Rahul", "2026-11-10");
    const bob = await ctx.signIn();

    expect(await overdueLending(bob.cookie)).toEqual([]);
  });
});
