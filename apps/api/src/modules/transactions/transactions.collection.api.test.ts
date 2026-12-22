import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildTransactionDocument, buildUserId } from "../../test-support/builders.js";

const DOCUMENT_VALIDATION_FAILURE = 121;
const DUPLICATE_KEY = 11000;
const RETRY_ID = randomUUID();

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext();
});

afterEach(async () => {
  await ctx.close();
});

const transactions = () => ctx.db.db.collection("transactions");

describe("transactions validator and indexes", () => {
  it("[FR-4.2] accepts a well-formed expense and income", async () => {
    for (const type of ["expense", "income"] as const) {
      await expect(
        transactions().insertOne(buildTransactionDocument({ type })),
      ).resolves.toMatchObject({ acknowledged: true });
    }
  });

  it("[FR-9.1] [FR-9.6] [FR-9.7] refuses a transaction inserted directly with bad data", async () => {
    const invalid: Record<string, unknown>[] = [
      { amount: 0 },
      { amount: -100 },
      { amount: 125.5 },
      { amount: "12550" },
      { amount: 1_000_000_001 },
      { type: "transfer" },
      { currency: "USD" },
      { date: "24/11/2026" },
      { date: new Date() },
      { categoryId: "6730f1a2b3c4d5e6f7a8b9c0" },
      { payee: "p".repeat(101) },
      { note: "n".repeat(501) },
      { source: { kind: "import" } },
      { source: {} },
      { deletedAt: "yesterday" },
      { userId: undefined },
      { version: 0 },
    ];

    for (const change of invalid) {
      const document = { ...buildTransactionDocument(), ...change };
      await expect(
        transactions().insertOne(document),
        JSON.stringify(change),
      ).rejects.toMatchObject({ code: DOCUMENT_VALIDATION_FAILURE });
    }
  });

  it("[FR-4.14] allows one retry key per user, and any number of transactions without one", async () => {
    const userId = buildUserId();
    await transactions().insertOne(buildTransactionDocument({ userId, idempotencyKey: RETRY_ID }));
    await transactions().insertMany([
      buildTransactionDocument({ userId }),
      buildTransactionDocument({ userId }),
      buildTransactionDocument({ idempotencyKey: RETRY_ID }),
    ]);

    await expect(
      transactions().insertOne(buildTransactionDocument({ userId, idempotencyKey: RETRY_ID })),
    ).rejects.toMatchObject({ code: DUPLICATE_KEY });
  });

  it("[FR-9.27] empties the Trash with a 30-day TTL index on deletedAt", async () => {
    const indexes = await transactions().indexes();
    const ttl = indexes.find((index) => index.name === "deletedAt_ttl");
    expect(ttl).toMatchObject({ key: { deletedAt: 1 }, expireAfterSeconds: 2_592_000 });
  });
});
