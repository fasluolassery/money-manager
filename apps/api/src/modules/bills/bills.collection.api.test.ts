import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import {
  buildBillCycleDocument,
  buildBillDocument,
  buildObjectId,
} from "../../test-support/builders.js";

const DOCUMENT_VALIDATION_FAILURE = 121;
const DUPLICATE_KEY = 11000;

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext();
});

afterEach(async () => {
  await ctx.close();
});

describe("bills and billCycles validators and indexes", () => {
  it("[FR-7.1] [FR-7.2] refuses a bill inserted directly with bad data", async () => {
    const bills = ctx.db.db.collection("bills");
    await expect(bills.insertOne(buildBillDocument())).resolves.toMatchObject({
      acknowledged: true,
    });
    const invalid: Record<string, unknown>[] = [
      { frequency: "weekly" },
      { dueDay: 32 },
      { amount: 0 },
      { name: "" },
      { nextDueDate: "12/12/2026" },
      { paused: "no" },
    ];
    for (const override of invalid) {
      await expect(bills.insertOne(buildBillDocument(override as never))).rejects.toMatchObject({
        code: DOCUMENT_VALIDATION_FAILURE,
      });
    }
  });

  it("[FR-7.18] refuses a bad cycle and a second cycle for the same due date", async () => {
    const cycles = ctx.db.db.collection("billCycles");
    const billId = buildObjectId();
    await cycles.insertOne(buildBillCycleDocument({ billId }));
    await expect(cycles.insertOne(buildBillCycleDocument({ billId }))).rejects.toMatchObject({
      code: DUPLICATE_KEY,
    });
    await expect(
      cycles.insertOne(buildBillCycleDocument({ status: "late" as never })),
    ).rejects.toMatchObject({ code: DOCUMENT_VALIDATION_FAILURE });
  });
});
