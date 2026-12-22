import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import { fixedClock } from "../../test-support/clock.js";

// 15:30 on 24 Nov 2026 in India, the profile's default timezone.
const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const bills = () => billRequests(ctx.app, ctx.config.APP_URL);
const transactions = () => ctx.db.db.collection("transactions");
const electricity = { name: "Electricity", amount: 180_000, nextDueDate: "2026-12-12" };

async function newBill(cookie: string, body: object = electricity) {
  return (await bills().create(cookie, body)).body.data;
}

describe("POST /bills/:id/pay", () => {
  it("[FR-7.11] [FR-7.12] [FR-7.13] [FR-7.14] [FR-7.18] pays early with a changed amount", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie);

    const paid = await bills().act(cookie, bill.id, "pay", { version: 1, amount: 175_000 });

    expect(paid.status).toBe(200);
    expect(paid.body.data).toMatchObject({ nextDueDate: "2027-01-12", dueDay: 12, version: 2 });
    expect(paid.body.data).not.toHaveProperty("userId");
    const [payment] = await transactions().find({ userId }).toArray();
    expect(payment).toMatchObject({
      type: "expense",
      amount: 175_000,
      date: "2026-11-24",
      note: "Electricity",
      payee: null,
      source: { kind: "bill" },
    });
    expect(payment?.categoryId.toHexString()).toBe(bill.categoryId);
    const { cycles } = (await bills().get(cookie, bill.id)).body.data;
    expect(cycles).toEqual([
      {
        id: payment?.source.billCycleId.toHexString(),
        dueDate: "2026-12-12",
        status: "paid",
        amount: 175_000,
        transactionId: payment?._id.toHexString(),
      },
    ]);
  });

  it("[FR-7.11] [FR-7.14] paying late keeps the schedule on the remembered day", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await newBill(cookie, { ...electricity, nextDueDate: "2026-10-31" });

    const first = await bills().act(cookie, bill.id, "pay", { version: 1, amount: 180_000 });
    const second = await bills().act(cookie, bill.id, "pay", { version: 2, amount: 180_000 });

    expect(first.body.data).toMatchObject({ nextDueDate: "2026-11-30", status: "later" });
    expect(second.body.data).toMatchObject({ nextDueDate: "2026-12-31", dueDay: 31 });
  });

  it("[FR-7.12] refuses a missing or zero amount", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await newBill(cookie);

    expect((await bills().act(cookie, bill.id, "pay", { version: 1 })).status).toBe(400);
    expect((await bills().act(cookie, bill.id, "pay", { version: 1, amount: 0 })).status).toBe(400);
  });
});

describe("POST /bills/:id/skip", () => {
  it("[FR-7.15] [FR-7.18] moves the due date on without a transaction", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie, { ...electricity, frequency: "quarterly" });

    const skipped = await bills().act(cookie, bill.id, "skip", { version: 1 });

    expect(skipped.body.data).toMatchObject({ nextDueDate: "2027-03-12", version: 2 });
    expect(await transactions().countDocuments({ userId })).toBe(0);
    const { cycles } = (await bills().get(cookie, bill.id)).body.data;
    expect(cycles).toMatchObject([
      { dueDate: "2026-12-12", status: "skipped", amount: null, transactionId: null },
    ]);
  });
});

describe("POST /bills/:id/undo", () => {
  it("[FR-7.19] undoing a payment removes its transaction and moves the date back", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie);
    await bills().act(cookie, bill.id, "pay", { version: 1, amount: 175_000 });

    const undone = await bills().act(cookie, bill.id, "undo", { version: 2 });

    expect(undone.status).toBe(200);
    expect(undone.body.data).toEqual({ ...bill, version: 3 });
    expect(await transactions().countDocuments({ userId })).toBe(0);
    expect((await bills().get(cookie, bill.id)).body.data.cycles).toEqual([]);
  });

  it("[FR-7.19] undoing a skip moves the date back", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await newBill(cookie);
    await bills().act(cookie, bill.id, "skip", { version: 1 });

    const undone = await bills().act(cookie, bill.id, "undo", { version: 2 });

    expect(undone.body.data).toEqual({ ...bill, version: 3 });
    expect((await bills().get(cookie, bill.id)).body.data.cycles).toEqual([]);
  });

  it("[FR-7.19] undoes only the most recent cycle, one at a time", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie);
    await bills().act(cookie, bill.id, "pay", { version: 1, amount: 175_000 });
    await bills().act(cookie, bill.id, "skip", { version: 2 });

    const undone = await bills().act(cookie, bill.id, "undo", { version: 3 });

    expect(undone.body.data.nextDueDate).toBe("2027-01-12");
    expect(await transactions().countDocuments({ userId })).toBe(1);
    const { cycles } = (await bills().get(cookie, bill.id)).body.data;
    expect(cycles).toMatchObject([{ dueDate: "2026-12-12", status: "paid" }]);
  });

  it("[FR-7.19] a payment already in the Trash is removed too", async () => {
    const { cookie, userId } = await ctx.signIn();
    const bill = await newBill(cookie);
    await bills().act(cookie, bill.id, "pay", { version: 1, amount: 175_000 });
    await transactions().updateMany({ userId }, { $set: { deletedAt: new Date(NOW) } });

    expect((await bills().act(cookie, bill.id, "undo", { version: 2 })).status).toBe(200);
    expect(await transactions().countDocuments({ userId })).toBe(0);
  });

  it("[FR-7.19] with no cycle there is nothing to undo", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await newBill(cookie);

    const response = await bills().act(cookie, bill.id, "undo", { version: 1 });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("RULE_VIOLATION");
  });
});
