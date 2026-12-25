import request from "supertest";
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
const balance = async (cookie: string) =>
  (await request(ctx.app).get("/api/v1/home").set("Cookie", cookie)).body.data.balance;

async function newGoal(cookie: string) {
  return (await goals().create(cookie, { name: "Goa trip", targetAmount: 2_000_000 })).body.data;
}

describe("POST /goals/:id/contributions", () => {
  it("[FR-6.2] [FR-6.3] adds a contribution without a transaction or a change to the balance", async () => {
    const { cookie, userId } = await ctx.signIn();
    const goal = await newGoal(cookie);
    const before = await balance(cookie);

    const response = await goals().contribute(cookie, goal.id, {
      version: 1,
      amount: 500_000,
      date: "2026-11-20",
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      saved: 500_000,
      remaining: 1_500_000,
      percent: 25,
      version: 2,
    });
    expect(Object.keys(response.body.data.contributions[0]).sort()).toEqual([
      "amount",
      "date",
      "id",
    ]);
    expect(await ctx.db.db.collection("transactions").countDocuments({ userId })).toBe(0);
    expect(await balance(cookie)).toBe(before);
  });

  it("[FR-6.8] the contribution that reaches the target may pass it and completes the goal", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);

    const response = await goals().contribute(cookie, goal.id, {
      version: 1,
      amount: 2_300_000,
      date: "2026-11-24",
    });

    expect(response.body.data).toMatchObject({
      saved: 2_300_000,
      remaining: 0,
      percent: 100,
      status: "completed",
      completedAt: NOW,
    });
  });
});

describe("POST /goals/:id/contributions rules", () => {
  it("[FR-6.8] a completed goal takes no new contributions", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);
    await goals().contribute(cookie, goal.id, {
      version: 1,
      amount: 2_000_000,
      date: "2026-11-24",
    });

    const response = await goals().contribute(cookie, goal.id, {
      version: 2,
      amount: 1,
      date: "2026-11-24",
    });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("RULE_VIOLATION");
  });

  it("[FR-6.4] there are no withdrawals: an amount of zero or below returns 400", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);

    for (const amount of [0, -100_000]) {
      const response = await goals().contribute(cookie, goal.id, {
        version: 1,
        amount,
        date: "2026-11-24",
      });
      expect(response.status).toBe(400);
    }
    expect((await goals().get(cookie, goal.id)).body.data.saved).toBe(0);
  });

  it("[FR-6.2] [FR-9.4] a future date returns 400; a stale version 409", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);
    await goals().update(cookie, goal.id, { version: 1, icon: "plane" });

    const future = await goals().contribute(cookie, goal.id, {
      version: 2,
      amount: 1,
      date: "2026-11-25",
    });
    const stale = await goals().contribute(cookie, goal.id, {
      version: 1,
      amount: 1,
      date: "2026-11-24",
    });

    expect(future.status).toBe(400);
    expect(stale.status).toBe(409);
    expect((await goals().get(cookie, goal.id)).body.data.contributions).toEqual([]);
  });

  it("[FR-6.2] a retry with the same idempotencyKey returns the goal, even with the old version", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);
    const body = {
      version: 1,
      amount: 100_000,
      date: "2026-11-20",
      idempotencyKey: crypto.randomUUID(),
    };

    const first = await goals().contribute(cookie, goal.id, body);
    const again = await goals().contribute(cookie, goal.id, body);

    expect(again.status).toBe(200);
    expect(again.body.data).toEqual(first.body.data);
  });
});

describe("the same contribution sent twice at once", () => {
  it("[FR-6.2] is saved once, and both get the goal", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);
    const body = {
      version: 1,
      amount: 100_000,
      date: "2026-11-20",
      idempotencyKey: crypto.randomUUID(),
    };

    const both = await Promise.all([
      goals().contribute(cookie, goal.id, body),
      goals().contribute(cookie, goal.id, body),
    ]);

    expect(both.map((r) => r.status).sort()).toEqual([200, 201]);
    expect(both[0].body.data).toEqual(both[1].body.data);
    expect((await goals().get(cookie, goal.id)).body.data.contributions).toHaveLength(1);
  });
});

describe("editing and deleting contributions", () => {
  it("[FR-6.5] [FR-6.10] fixing a contribution below the target makes the goal active again", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);
    const done = await goals().contribute(cookie, goal.id, {
      version: 1,
      amount: 2_000_000,
      date: "2026-11-10",
    });
    const path = { id: goal.id, contributionId: done.body.data.contributions[0].id };

    const response = await goals().editContribution(cookie, path, {
      version: 2,
      amount: 1_800_000,
      date: "2026-11-11",
    });

    expect(response.body.data).toMatchObject({
      status: "active",
      saved: 1_800_000,
      completedAt: null,
    });
    expect(response.body.data.contributions[0]).toMatchObject({ date: "2026-11-11" });
  });

  it("[FR-6.5] [FR-6.10] deleting a contribution makes a completed goal active again", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);
    const done = await goals().contribute(cookie, goal.id, {
      version: 1,
      amount: 2_000_000,
      date: "2026-11-10",
    });
    const path = { id: goal.id, contributionId: done.body.data.contributions[0].id };

    const response = await goals().deleteContribution(cookie, path, { version: 2 });

    expect(response.body.data).toMatchObject({ status: "active", saved: 0, contributions: [] });
  });

  it("[FR-6.5] an unknown contribution is a 404 and a stale version a 409", async () => {
    const { cookie } = await ctx.signIn();
    const goal = await newGoal(cookie);
    const saved = await goals().contribute(cookie, goal.id, {
      version: 1,
      amount: 100,
      date: "2026-11-10",
    });
    const path = { id: goal.id, contributionId: saved.body.data.contributions[0].id };

    const missing = { id: goal.id, contributionId: "6730f1a2b3c4d5e6f7a8b9ff" };
    expect(
      (await goals().editContribution(cookie, missing, { version: 2, amount: 1 })).status,
    ).toBe(404);
    expect((await goals().deleteContribution(cookie, path, { version: 1 })).status).toBe(409);
    expect((await goals().get(cookie, goal.id)).body.data.saved).toBe(100);
  });
});
