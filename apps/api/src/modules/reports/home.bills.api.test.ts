import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import { fixedClock } from "../../test-support/clock.js";

// 23:50 on 24 Nov 2026 in India: still the 24th there, though already the 25th in some places.
const NOW = "2026-11-24T18:20:00.000Z";

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
});

afterEach(async () => {
  await ctx.close();
});

const bills = () => billRequests(ctx.app, ctx.config.APP_URL);
const billsDue = async (cookie: string) =>
  (await request(ctx.app).get("/api/v1/home").set("Cookie", cookie)).body.data.billsDue;
const names = (due: { name: string }[]) => due.map((bill) => bill.name);

async function addBill(cookie: string, name: string, nextDueDate: string) {
  return (await bills().create(cookie, { name, amount: 100_000, nextDueDate })).body.data;
}

describe("GET /home bills due", () => {
  it("[FR-12.3] [FR-7.8] [FR-7.9] lists overdue and upcoming bills, next due first", async () => {
    const { cookie } = await ctx.signIn();
    await addBill(cookie, "In four days", "2026-11-28");
    await addBill(cookie, "In three days", "2026-11-27");
    await addBill(cookie, "Today", "2026-11-24");
    await addBill(cookie, "Yesterday", "2026-11-23");

    const due = await billsDue(cookie);

    expect(names(due)).toEqual(["Yesterday", "Today", "In three days"]);
    expect(due.map((bill: { status: string }) => bill.status)).toEqual([
      "overdue",
      "upcoming",
      "upcoming",
    ]);
    expect(due[0]).not.toHaveProperty("userId");
    expect(due[0]).not.toHaveProperty("idempotencyKey");
  });

  it("[FR-7.7] [FR-7.16] a paused bill isn't listed, however late", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await addBill(cookie, "Gym", "2026-11-01");
    await bills().act(cookie, bill.id, "pause", { version: 1 });

    expect(await billsDue(cookie)).toEqual([]);
  });

  it("[FR-12.3] [FR-7.14] paying a bill takes it off Home", async () => {
    const { cookie } = await ctx.signIn();
    const bill = await addBill(cookie, "Electricity", "2026-11-25");

    await bills().act(cookie, bill.id, "pay", { version: 1, amount: 100_000 });

    expect(await billsDue(cookie)).toEqual([]);
  });

  it("[FR-12.3] shows only the user's own bills", async () => {
    const alice = await ctx.signIn();
    await addBill(alice.cookie, "Electricity", "2026-11-25");
    const bob = await ctx.signIn();

    expect(await billsDue(bob.cookie)).toEqual([]);
  });
});
