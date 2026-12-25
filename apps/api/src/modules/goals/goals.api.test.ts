import { VALIDATION_MESSAGES } from "@money-manager/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { fixedClock } from "../../test-support/clock.js";
import { goalRequests } from "../../test-support/goal-requests.js";

// 15:30 on 24 Nov 2026 in India.
const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const goals = () => goalRequests(ctx.app, ctx.config.APP_URL);
const goa = {
  name: "Goa trip",
  targetAmount: 2_000_000,
  deadline: "2026-12-31",
  icon: "beach",
  colour: "blue",
};

describe("POST /goals", () => {
  it("[FR-6.1] creates a goal with nothing saved yet", async () => {
    const { cookie } = await ctx.signIn();

    const response = await goals().create(cookie, goa);

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      id: expect.any(String),
      name: "Goa trip",
      targetAmount: 2_000_000,
      currency: "INR",
      deadline: "2026-12-31",
      icon: "beach",
      colour: "blue",
      saved: 0,
      remaining: 2_000_000,
      percent: 0,
      status: "active",
      completedAt: null,
      contributions: [],
      version: 1,
    });
  });

  it("[FR-6.1] without a deadline or icon it gets none and the violet target", async () => {
    const { cookie } = await ctx.signIn();

    const response = await goals().create(cookie, { name: "Laptop", targetAmount: 8_000_000 });

    expect(response.body.data).toMatchObject({ deadline: null, icon: "target", colour: "violet" });
  });

  it("[FR-6.1] refuses an icon or colour that isn't in the list with 400", async () => {
    const { cookie } = await ctx.signIn();
    for (const [field, value] of [
      ["icon", "🎯"],
      ["colour", "red"],
    ] as const) {
      const response = await goals().create(cookie, { ...goa, [field]: value });
      expect(response.status, field).toBe(400);
      expect(response.body.error.details).toEqual([{ field, message: VALIDATION_MESSAGES[field] }]);
    }
  });

  it("[FR-6.1] a retry with the same idempotencyKey returns the first goal", async () => {
    const { cookie, userId } = await ctx.signIn();
    const body = { ...goa, idempotencyKey: crypto.randomUUID() };

    const first = await goals().create(cookie, body);
    const again = await goals().create(cookie, body);

    expect(again.status).toBe(200);
    expect(again.body.data).toEqual(first.body.data);
    expect(await ctx.db.db.collection("goals").countDocuments({ userId })).toBe(1);
  });

  it("[FR-9.4] a deadline in the past returns 400; today is fine", async () => {
    const { cookie } = await ctx.signIn();

    const past = await goals().create(cookie, { ...goa, deadline: "2026-11-23" });
    const today = await goals().create(cookie, { ...goa, deadline: "2026-11-24" });

    expect(past.status).toBe(400);
    expect(past.body.error.details).toEqual([
      { field: "deadline", message: "Deadline can't be in the past" },
    ]);
    expect(today.status).toBe(201);
  });
});

describe("GET /goals", () => {
  it("[FR-6.7] lists newest first and filters active or completed", async () => {
    const { cookie } = await ctx.signIn();
    await goals().create(cookie, goa);
    const laptop = (await goals().create(cookie, { name: "Laptop", targetAmount: 100_000 })).body
      .data;
    await goals().contribute(cookie, laptop.id, {
      version: 1,
      amount: 100_000,
      date: "2026-11-24",
    });
    const names = (response: { body: { data: { name: string }[] } }) =>
      response.body.data.map((g) => g.name);

    expect(names(await goals().list(cookie))).toEqual(["Laptop", "Goa trip"]);
    expect(names(await goals().list(cookie, { status: "active" }))).toEqual(["Goa trip"]);
    expect(names(await goals().list(cookie, { status: "completed" }))).toEqual(["Laptop"]);
    expect((await goals().list(cookie, { status: "overdue" })).status).toBe(400);
  });

  it("[FR-6.6] fetches one goal by id, with no internal fields", async () => {
    const { cookie } = await ctx.signIn();
    const { id } = (await goals().create(cookie, goa)).body.data;

    const response = await goals().get(cookie, id);

    expect(response.body.data).toMatchObject({ id, name: "Goa trip" });
    expect(response.text).not.toMatch(/userId|_id|idempotencyKey/);
  });
});

describe("isolation", () => {
  it("[FR-6.1] another user's goal is a 404 on every endpoint and never listed", async () => {
    const alice = await ctx.signIn();
    const { id } = (await goals().create(alice.cookie, goa)).body.data;
    const bob = await ctx.signIn();
    const path = { id, contributionId: "6730f1a2b3c4d5e6f7a8b9ff" };

    expect((await goals().list(bob.cookie)).body.data).toEqual([]);
    expect((await goals().get(bob.cookie, id)).status).toBe(404);
    expect((await goals().update(bob.cookie, id, { version: 1, name: "Mine" })).status).toBe(404);
    expect((await goals().remove(bob.cookie, id, { version: 1 })).status).toBe(404);
    const contribution = { version: 1, amount: 1, date: "2026-11-24" };
    expect((await goals().contribute(bob.cookie, id, contribution)).status).toBe(404);
    expect(
      (await goals().editContribution(bob.cookie, path, { version: 1, amount: 1 })).status,
    ).toBe(404);
    expect((await goals().deleteContribution(bob.cookie, path, { version: 1 })).status).toBe(404);
    expect((await goals().get(alice.cookie, id)).body.data).toMatchObject({
      name: "Goa trip",
      version: 1,
    });
  });
});
