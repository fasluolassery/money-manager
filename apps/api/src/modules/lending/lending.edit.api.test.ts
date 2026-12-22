import { asValue } from "awilix";
import { afterEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import {
  buildObjectId,
  buildRepaymentDocument,
  buildTransactionDocument,
} from "../../test-support/builders.js";
import { fixedClock } from "../../test-support/clock.js";
import { lendingRequests } from "../../test-support/lending-requests.js";

const NOW = "2026-11-24T10:00:00.000Z";

let ctx: AuthTestContext;

async function start(options: Parameters<typeof createAuthTestContext>[2] = {}) {
  ctx = await createAuthTestContext({}, undefined, { clock: fixedClock(NOW), ...options });
}

afterEach(async () => {
  await ctx.close();
});

const lending = () => lendingRequests(ctx.app, ctx.config.APP_URL);
const transactions = () => ctx.db.db.collection("transactions");
const rahul = { person: "Rahul", amount: 500_000, date: "2026-11-01" };

/** A record with two repayments of ₹1,000 and ₹1,500 and their transactions, one in the Trash. */
async function recordWithRepayments(cookie: string, userId: string) {
  const record = (await lending().create(cookie, rahul)).body.data;
  const recordId = buildObjectId({ hex: record.id });
  const repaid = [100_000, 150_000].map((amount, i) =>
    buildTransactionDocument({
      userId,
      type: "income",
      amount,
      source: { kind: "lending", recordId },
      deletedAt: i === 1 ? new Date(NOW) : null,
    }),
  );
  const { insertedIds } = await transactions().insertMany(repaid);
  const repayments = Object.values(insertedIds).map((transactionId, i) =>
    buildRepaymentDocument({ transactionId, amount: repaid[i]?.amount ?? 0 }),
  );
  await ctx.db.db
    .collection("lendingRecords")
    .updateOne({ _id: recordId }, { $set: { repayments } });
  return record;
}

describe("PATCH /lending/:id", () => {
  it("[FR-8.10] an edit updates the record's transaction too", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const record = (await lending().create(cookie, rahul)).body.data;

    const response = await lending().update(cookie, record.id, {
      version: 1,
      person: "Rahul K",
      amount: 450_000,
      date: "2026-11-02",
      note: "Train tickets",
      direction: "borrowed",
    });

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      amount: 450_000,
      direction: "borrowed",
      version: 2,
    });
    expect(await transactions().findOne({ userId })).toMatchObject({
      type: "income",
      amount: 450_000,
      date: "2026-11-02",
      payee: "Rahul K",
      note: "Train tickets",
      version: 2,
    });
  });

  it("[FR-8.11] [FR-8.6] the amount can drop to what's repaid, which settles the record, not below", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const record = await recordWithRepayments(cookie, userId);

    const below = await lending().update(cookie, record.id, { version: 1, amount: 249_999 });
    const settled = await lending().update(cookie, record.id, { version: 1, amount: 250_000 });
    const reopened = await lending().update(cookie, record.id, { version: 2, amount: 300_000 });

    expect(below.status).toBe(422);
    expect(settled.body.data).toMatchObject({
      status: "settled",
      remaining: 0,
      totalRepaid: 250_000,
    });
    expect(settled.body.data.settledAt).toBe(NOW);
    expect(reopened.body.data).toMatchObject({
      status: "open",
      remaining: 50_000,
      settledAt: null,
    });
  });
});

describe("PATCH /lending/:id rules", () => {
  it("[FR-8.12] direction can't change once there are repayments", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const record = await recordWithRepayments(cookie, userId);

    const response = await lending().update(cookie, record.id, {
      version: 1,
      direction: "borrowed",
    });

    expect(response.status).toBe(422);
    expect(response.body.error.code).toBe("RULE_VIOLATION");
  });

  it("[FR-9.4] the dates keep their rules after an edit, and dueDate null clears it", async () => {
    await start();
    const { cookie } = await ctx.signIn();
    const record = (await lending().create(cookie, { ...rahul, dueDate: "2026-11-10" })).body.data;
    const edit = (body: object) => lending().update(cookie, record.id, { version: 1, ...body });

    expect((await edit({ date: "2026-11-11" })).status).toBe(400);
    expect((await edit({ date: "2026-11-30" })).status).toBe(400);
    expect((await edit({ dueDate: null })).body.data).toMatchObject({ dueDate: null, version: 2 });
  });
});

describe("PATCH /lending/:id stale", () => {
  it("[FR-8.10] a stale version returns 409 and changes neither the record nor its transaction", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const record = (await lending().create(cookie, rahul)).body.data;
    await lending().update(cookie, record.id, { version: 1, note: "Rent" });
    const before = await transactions().findOne({ userId });

    const response = await lending().update(cookie, record.id, { version: 1, amount: 1 });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("STALE_RECORD");
    expect(await transactions().findOne({ userId })).toEqual(before);
    expect((await lending().get(cookie, record.id)).body.data).toMatchObject({ amount: 500_000 });
  });
});

describe("DELETE /lending/:id", () => {
  it("[FR-8.14] [FR-9.28] deletes the record and every transaction it made, Trash included", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const record = await recordWithRepayments(cookie, userId);
    await transactions().insertOne(buildTransactionDocument({ userId, payee: "Swiggy" }));

    const response = await lending().remove(cookie, record.id, { version: 1 });

    expect(response.body.data).toEqual({ id: record.id });
    expect((await lending().get(cookie, record.id)).status).toBe(404);
    const left = await transactions().find({ userId }).toArray();
    expect(left.map((t) => t.payee)).toEqual(["Swiggy"]);
  });

  it("[FR-8.14] a stale version returns 409 and keeps the record and its transactions", async () => {
    await start();
    const { cookie, userId } = await ctx.signIn();
    const record = await recordWithRepayments(cookie, userId);
    await lending().update(cookie, record.id, { version: 1, note: "Rent" });

    const response = await lending().remove(cookie, record.id, { version: 1 });

    expect(response.status).toBe(409);
    expect(await transactions().countDocuments({ userId })).toBe(3);
    expect((await lending().get(cookie, record.id)).status).toBe(200);
  });
});

describe("all or nothing", () => {
  it("[FR-8.8] a failure while creating leaves neither the record nor its transaction", async () => {
    await start({
      register: (container) => {
        const real = container.cradle.transactionsRepository;
        container.register({
          transactionsRepository: asValue({
            ...real,
            insertLendingTransaction: async () => {
              throw new Error("disk full");
            },
          }),
        });
      },
    });
    const { cookie, userId } = await ctx.signIn();

    const response = await lending().create(cookie, rahul);

    expect(response.status).toBe(500);
    expect(await ctx.db.db.collection("lendingRecords").countDocuments({ userId })).toBe(0);
    expect(await transactions().countDocuments({ userId })).toBe(0);
  });
});
