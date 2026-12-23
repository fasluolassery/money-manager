import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Clock } from "../../clock.js";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";

const SIGNED_UP = new Date("2026-11-01T10:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

let ctx: AuthTestContext;
let now: Date;
/** A clock the test moves forward, to cross the 30 days (FR-10.5). */
const movingClock: Clock = { now: () => new Date(now.getTime()) };
const advanceDays = (days: number) => {
  now = new Date(now.getTime() + days * DAY_MS);
};

beforeEach(async () => {
  now = SIGNED_UP;
  ctx = await createAuthTestContext({}, undefined, { clock: movingClock });
});

afterEach(async () => {
  await ctx.close();
});

const backupReminder = async (cookie: string) =>
  (await request(ctx.app).get("/api/v1/home").set("Cookie", cookie)).body.data.backupReminder;

describe("GET /home backup reminder", () => {
  it("[FR-10.5] [FR-12.3] reminds 30 days after signup when there's been no backup", async () => {
    const { cookie } = await ctx.signIn();
    expect(await backupReminder(cookie)).toBe(false);

    advanceDays(29);
    expect(await backupReminder(cookie)).toBe(false);

    advanceDays(1);
    expect(await backupReminder(cookie)).toBe(true);
  });

  it("[FR-10.5] downloading a backup hides the reminder for another 30 days", async () => {
    const { cookie } = await ctx.signIn();
    advanceDays(31);
    expect(await backupReminder(cookie)).toBe(true);

    const download = await request(ctx.app).get("/api/v1/me/backup").set("Cookie", cookie);
    expect(download.status).toBe(200);
    expect(await backupReminder(cookie)).toBe(false);

    advanceDays(29);
    expect(await backupReminder(cookie)).toBe(false);
    advanceDays(1);
    expect(await backupReminder(cookie)).toBe(true);
  });
});
