import { backupFileSchema } from "@money-manager/shared";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import { seedDevData } from "../../seed/seed.service.js";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { billRequests } from "../../test-support/bill-requests.js";
import { fixedClock } from "../../test-support/clock.js";
import { lendingRequests } from "../../test-support/lending-requests.js";
import { meRequests } from "../../test-support/me-requests.js";
import { transactionRequests } from "../../test-support/transaction-requests.js";

// 20:00 UTC is already the 25th in Asia/Kolkata, the user's timezone.
const NOW = "2026-11-24T20:00:00.000Z";
const LOCAL_DATE = "2026-11-25";

const COLLECTIONS = {
  categories: "categories",
  transactions: "transactions",
  goals: "goals",
  bills: "bills",
  billCycles: "billCycles",
  lendingRecords: "lendingRecords",
} as const;

let ctx: AuthTestContext;

afterEach(async () => {
  await ctx.close();
});

const getBackup = (cookie: string) =>
  request(ctx.app).get("/api/v1/me/backup").set("Cookie", cookie);

/** A signed-in user with the sample data, a paid bill, a repayment and a transaction in the Trash. */
async function userWithData(name: string) {
  const user = await ctx.signIn();
  const { cradle } = ctx.container;
  await seedDevData(cradle, { userId: user.userId, name, email: `${name}@example.com` });
  const { APP_URL } = ctx.config;
  const [bill] = (await billRequests(ctx.app, APP_URL).list(user.cookie)).body.data;
  const paid = await billRequests(ctx.app, APP_URL).act(user.cookie, bill.id, "pay", {
    version: bill.version,
    amount: bill.amount,
  });
  const [record] = (await lendingRequests(ctx.app, APP_URL).list(user.cookie)).body.data;
  const repaid = await lendingRequests(ctx.app, APP_URL).repay(user.cookie, record.id, {
    version: record.version,
    amount: 100,
    date: "2026-11-20",
  });
  const transactions = transactionRequests(ctx.app, APP_URL);
  const { items } = (await transactions.list(user.cookie)).body.data;
  // Bill and lending transactions are removed through their bill or record, so trash a manual one.
  const manual = items.find((t: { source: { kind: string } }) => t.source.kind === "manual");
  const trashed = await transactions.moveToTrash(user.cookie, manual.id, {
    version: manual.version,
  });
  expect({ paid: paid.status, repaid: repaid.status, trashed: trashed.status }).toEqual({
    paid: 200,
    repaid: 201,
    trashed: 200,
  });
  return user;
}

/** The ids the database holds for the user, per collection. */
async function storedIds(userId: string) {
  const entries = await Promise.all(
    Object.entries(COLLECTIONS).map(async ([key, name]) => {
      const documents = await ctx.db.db.collection(name).find({ userId }).toArray();
      return [key, documents.map((d) => d._id.toHexString()).sort()] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<keyof typeof COLLECTIONS, string[]>;
}

describe("GET /me/backup: the file", () => {
  it("[FR-10.3] [FR-10.4] has every document of the user's and nothing of another user's", async () => {
    ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
    const other = await userWithData("other");
    const user = await userWithData("owner");

    const res = await getBackup(user.cookie);

    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toMatch(/application\/json/);
    expect(res.headers["content-disposition"]).toBe(
      `attachment; filename=outgo-backup-${LOCAL_DATE}.json`,
    );
    const file = backupFileSchema.parse(JSON.parse(res.text));
    expect(file).toMatchObject({ formatVersion: 3, exportedAt: NOW });
    expect(file.categories.find((c) => c.name === "Food")).toMatchObject({
      icon: "burger",
      colour: "orange",
    });
    const stored = await storedIds(user.userId);
    for (const key of Object.keys(COLLECTIONS) as (keyof typeof COLLECTIONS)[]) {
      expect(stored[key].length, key).toBeGreaterThan(0);
      expect(file[key].map((item) => item.id).sort(), key).toEqual(stored[key]);
    }
    expect(file.transactions.filter((t) => t.deletedAt !== null)).toHaveLength(1);
    expect(file.lendingRecords.flatMap((r) => r.repayments)).toHaveLength(1);
    expect(file.goals.flatMap((g) => g.contributions).length).toBeGreaterThan(0);
    for (const id of Object.values(await storedIds(other.userId)).flat()) {
      expect(res.text).not.toContain(id);
    }
  });

  it("[FR-10.3] holds no internal fields and no sign-in, session or token data", async () => {
    ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
    const user = await userWithData("owner");

    const res = await getBackup(user.cookie);

    expect(res.status).toBe(200);
    expect(res.text).not.toMatch(/userId|"_id"|nameLower|idempotencyKey|session|token/i);
    expect(res.text).not.toContain(user.sessionToken);
    expect(res.text).not.toContain("@example.com");
    expect(res.text).not.toContain(user.userId);
  });
});

describe("GET /me/backup: formats, records and limits", () => {
  it("[FR-10.3] keeps money in paise and dates as YYYY-MM-DD, as stored", async () => {
    ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
    const user = await userWithData("owner");

    const file = JSON.parse((await getBackup(user.cookie)).text);

    const stored = await ctx.db.db
      .collection("transactions")
      .find({ userId: user.userId })
      .toArray();
    for (const document of stored) {
      const exported = file.transactions.find(
        (t: { id: string }) => t.id === document._id.toHexString(),
      );
      expect(exported).toMatchObject({ amount: document.amount, date: document.date });
      expect(Number.isInteger(exported.amount)).toBe(true);
      expect(exported.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(file.profile.openingBalanceDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("[FR-10.5] records lastBackupAt without changing the profile's version", async () => {
    ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
    const user = await ctx.signIn();
    const profiles = ctx.db.db.collection("profiles");
    const before = await profiles.findOne({ userId: user.userId });

    const file = JSON.parse((await getBackup(user.cookie)).text);

    const after = await profiles.findOne({ userId: user.userId });
    expect(after?.lastBackupAt).toEqual(new Date(NOW));
    expect(after?.version).toBe(before?.version);
    expect(file.profile.lastBackupAt).toBe(NOW);
    const me = await meRequests(ctx.app, ctx.config.APP_URL).getMe(user.cookie);
    expect(me.body.data.lastBackupAt).toBe(NOW);
  });

  it("[FR-10.10] allows the hourly number of downloads per user, then answers 429", async () => {
    ctx = await createAuthTestContext({ RATE_LIMIT_BACKUP: 2 }, undefined, {
      clock: fixedClock(NOW),
    });
    const first = await ctx.signIn();
    const second = await ctx.signIn();

    const statuses: number[] = [];
    for (let i = 0; i < 3; i++) statuses.push((await getBackup(first.cookie)).status);

    expect(statuses).toEqual([200, 200, 429]);
    expect((await getBackup(first.cookie)).body.error.code).toBe("RATE_LIMITED");
    expect((await getBackup(second.cookie)).status).toBe(200);
  });

  it("[FR-10.7] answers 401 without a session", async () => {
    ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW) });
    const res = await request(ctx.app).get("/api/v1/me/backup");
    expect(res.status).toBe(401);
  });
});
