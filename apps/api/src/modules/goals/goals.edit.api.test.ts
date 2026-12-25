import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { fixedClock } from "../../test-support/clock.js";
import { goalRequests } from "../../test-support/goal-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const goals = () => goalRequests(ctx.app, ctx.config.APP_URL);

/** Goa trip: ₹20,000 with ₹14,000 saved; the goal is at version 2. */
async function partlySaved(cookie: string) {
  const goal = (
    await goals().create(cookie, {
      name: "Goa trip",
      targetAmount: 2_000_000,
      deadline: "2026-12-31",
    })
  ).body.data;
  await goals().contribute(cookie, goal.id, { version: 1, amount: 1_400_000, date: "2026-11-10" });
  return goal.id as string;
}

describe("PATCH /goals/:id target", () => {
  it("[FR-6.9] lowering the target to the saved amount completes the goal", async () => {
    const { cookie } = await ctx.signIn();
    const id = await partlySaved(cookie);

    const response = await goals().update(cookie, id, { version: 2, targetAmount: 1_400_000 });

    expect(response.body.data).toMatchObject({
      status: "completed",
      percent: 100,
      remaining: 0,
      completedAt: NOW,
      version: 3,
    });
  });

  it("[FR-6.11] a completed goal can be edited, and raising its target above the saved amount reopens it", async () => {
    const { cookie } = await ctx.signIn();
    const id = await partlySaved(cookie);
    await goals().update(cookie, id, { version: 2, targetAmount: 1_000_000 });

    const renamed = await goals().update(cookie, id, {
      version: 3,
      name: "Goa, finally",
      icon: "plane",
      colour: "teal",
    });
    const reopened = await goals().update(cookie, id, { version: 4, targetAmount: 1_500_000 });

    expect(renamed.body.data).toMatchObject({
      name: "Goa, finally",
      icon: "plane",
      colour: "teal",
      status: "completed",
    });
    expect(reopened.body.data).toMatchObject({
      status: "active",
      remaining: 100_000,
      completedAt: null,
    });
  });
});

describe("PATCH /goals/:id deadline", () => {
  it("[FR-9.4] [FR-6.7] a past deadline returns 400; null clears it", async () => {
    const { cookie } = await ctx.signIn();
    const id = await partlySaved(cookie);

    const past = await goals().update(cookie, id, { version: 2, deadline: "2026-11-01" });
    const cleared = await goals().update(cookie, id, { version: 2, deadline: null });

    expect(past.status).toBe(400);
    expect(cleared.body.data).toMatchObject({ deadline: null, status: "active" });
  });

  it("[FR-6.7] a goal past its deadline shows as overdue and stays open", async () => {
    const { cookie, userId } = await ctx.signIn();
    const id = await partlySaved(cookie);
    await ctx.db.db.collection("goals").updateOne({ userId }, { $set: { deadline: "2026-11-20" } });

    const response = await goals().get(cookie, id);

    expect(response.body.data).toMatchObject({ status: "overdue", completedAt: null });
    const contributed = await goals().contribute(cookie, id, {
      version: 2,
      amount: 1,
      date: "2026-11-24",
    });
    expect(contributed.status).toBe(201);
  });

  it("[FR-6.1] a stale version returns 409 and changes nothing", async () => {
    const { cookie } = await ctx.signIn();
    const id = await partlySaved(cookie);
    const before = (await goals().get(cookie, id)).body.data;

    const response = await goals().update(cookie, id, { version: 1, name: "Old" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("STALE_RECORD");
    expect((await goals().get(cookie, id)).body.data).toEqual(before);
  });
});

describe("DELETE /goals/:id", () => {
  it("[FR-6.12] [FR-9.28] deletes the goal and its contributions for good", async () => {
    const { cookie, userId } = await ctx.signIn();
    const id = await partlySaved(cookie);

    const response = await goals().remove(cookie, id, { version: 2 });

    expect(response.body.data).toEqual({ id });
    expect((await goals().get(cookie, id)).status).toBe(404);
    expect(await ctx.db.db.collection("goals").countDocuments({ userId })).toBe(0);
  });

  it("[FR-6.12] a stale version returns 409 and keeps the goal", async () => {
    const { cookie } = await ctx.signIn();
    const id = await partlySaved(cookie);

    expect((await goals().remove(cookie, id, { version: 1 })).status).toBe(409);
    expect((await goals().get(cookie, id)).status).toBe(200);
  });
});
