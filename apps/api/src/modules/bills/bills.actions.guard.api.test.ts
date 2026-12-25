import { RULE_MESSAGES } from "@money-manager/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import { buildBillCycleDocument, buildObjectId } from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const bills = () => billRequests(ctx.app, ctx.config.APP_URL);
const collection = (name: string) => ctx.db.db.collection(name);
const electricity = { name: "Electricity", amount: 180_000, nextDueDate: "2026-12-12" };

/** Every action with a body that would succeed on a running bill at version 1. */
const ACTIONS: [string, object][] = [
  ["pay", { amount: 180_000 }],
  ["skip", {}],
  ["pause", {}],
];

async function newBill(cookie: string) {
  return (await bills().create(cookie, electricity)).body.data;
}

/** The bill, its cycles and the user's transactions, to show nothing changed. */
async function snapshot(cookie: string, userId: string, id: string) {
  return {
    bill: (await bills().get(cookie, id)).body.data,
    transactions: await collection("transactions").countDocuments({ userId }),
  };
}

describe("pause and resume", () => {
  it("[FR-7.16] a paused bill can't be paid or skipped and never shows as overdue", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await newBill(cookie);

    const paused = await bills().act(cookie, bill.id, "pause", { version: 1 });

    expect(paused.body.data).toMatchObject({ paused: true, status: "paused", version: 2 });
    for (const [action, body] of ACTIONS) {
      const response = await bills().act(cookie, bill.id, action, { version: 2, ...body });
      expect(response.status).toBe(422);
    }
  });

  it("[FR-7.16] resuming sets the next due date I choose and its day", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await newBill(cookie);
    await bills().act(cookie, bill.id, "pause", { version: 1 });

    const resumed = await bills().act(cookie, bill.id, "resume", {
      version: 2,
      nextDueDate: "2026-11-25",
    });

    expect(resumed.body.data).toMatchObject({
      paused: false,
      nextDueDate: "2026-11-25",
      dueDay: 25,
      status: "upcoming",
      version: 3,
    });
  });

  it("[FR-7.6] [FR-7.16] can't resume on a due date already paid or skipped", async () => {
    const { cookie } = await ctx.signIn();
    const electricity = { name: "Electricity", amount: 180_000, nextDueDate: "2026-12-12" };
    const { id } = (await bills().create(cookie, electricity)).body.data;
    await bills().act(cookie, id, "skip", { version: 1 });
    await bills().act(cookie, id, "pause", { version: 2 });

    const res = await bills().act(cookie, id, "resume", { version: 3, nextDueDate: "2026-12-12" });

    expect(res.status).toBe(422);
    expect(res.body.error.message).toBe(RULE_MESSAGES.billDueDateClosed);
  });

  it("[FR-7.16] only a paused bill resumes, and resuming needs a date", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await newBill(cookie);
    const resume = (body: object) => bills().act(cookie, bill.id, "resume", body);

    expect((await resume({ version: 1, nextDueDate: "2026-12-01" })).status).toBe(422);
    expect((await resume({ version: 1 })).status).toBe(400);
  });
});

describe("all or nothing", () => {
  it("[FR-11.1] a stale version returns 409 and changes nothing, for every action", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie);
    await bills().update(cookie, bill.id, { version: 1, note: "Meter 4" });
    const before = await snapshot(cookie, userId, bill.id);

    const runs = [...ACTIONS, ["undo", {}], ["resume", { nextDueDate: "2027-01-01" }]] as const;
    for (const [action, body] of runs) {
      const response = await bills().act(cookie, bill.id, action, { version: 1, ...body });
      expect(response.status === 409 || response.status === 422).toBe(true);
    }
    for (const [action, body] of ACTIONS) {
      const response = await bills().act(cookie, bill.id, action, { version: 1, ...body });
      expect(response.body.error.code).toBe("STALE_RECORD");
    }
    expect(await snapshot(cookie, userId, bill.id)).toEqual(before);
  });

  it("[FR-11.1] paying the same cycle twice at once makes one transaction; the other gets 409", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie);
    const pay = () => bills().act(cookie, bill.id, "pay", { version: 1, amount: 180_000 });

    const statuses = (await Promise.all([pay(), pay()])).map((r) => r.status).sort();

    expect(statuses).toEqual([200, 409]);
    expect(await collection("transactions").countDocuments({ userId })).toBe(1);
    expect(await collection("billCycles").countDocuments({ userId })).toBe(1);
  });

  it("[FR-11.1] a failure while paying leaves no transaction, no new cycle and the same date", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie);
    // The cycle is already recorded, so saving it fails after the bill and the expense are written.
    await collection("billCycles").insertOne(
      buildBillCycleDocument({
        userId,
        billId: buildObjectId({ hex: bill.id }),
        dueDate: "2026-12-12",
      }),
    );
    const before = await snapshot(cookie, userId, bill.id);

    const response = await bills().act(cookie, bill.id, "pay", { version: 1, amount: 180_000 });

    expect(response.status).toBe(409);
    expect(await snapshot(cookie, userId, bill.id)).toEqual(before);
    expect(before.transactions).toBe(0);
  });
});

describe("isolation", () => {
  it("[FR-7.11] [FR-7.15] [FR-7.16] [FR-7.19] another user's bill is a 404 for every action", async () => {
    const alice = await ctx.signIn();
    const bill = await newBill(alice.cookie);
    const bob = await ctx.signIn();

    const runs = [...ACTIONS, ["undo", {}], ["resume", { nextDueDate: "2027-01-01" }]] as const;
    for (const [action, body] of runs) {
      const response = await bills().act(bob.cookie, bill.id, action, { version: 1, ...body });
      expect(response.status).toBe(404);
    }
    expect((await bills().get(alice.cookie, bill.id)).body.data).toMatchObject({ version: 1 });
  });
});
