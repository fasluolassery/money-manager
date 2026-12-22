import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildLendingRecordDocument, buildRepaymentDocument } from "../../test-support/builders.js";

const DOCUMENT_VALIDATION_FAILURE = 121;

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext();
});

afterEach(async () => {
  await ctx.close();
});

describe("lendingRecords validator", () => {
  it("[FR-8.1] [FR-8.3] refuses a record or repayment inserted directly with bad data", async () => {
    const records = ctx.db.db.collection("lendingRecords");
    await expect(
      records.insertOne(buildLendingRecordDocument({ repayments: [buildRepaymentDocument()] })),
    ).resolves.toMatchObject({ acknowledged: true });
    const invalid: Record<string, unknown>[] = [
      { direction: "gave" },
      { amount: 0 },
      { amount: 1.5 },
      { person: "" },
      { date: "1/11/2026" },
      { dueDate: "soon" },
      { repayments: [buildRepaymentDocument({ amount: -100 })] },
      { repayments: [{ amount: 100 }] },
    ];
    for (const override of invalid) {
      await expect(
        records.insertOne(buildLendingRecordDocument(override as never)),
      ).rejects.toMatchObject({ code: DOCUMENT_VALIDATION_FAILURE });
    }
  });
});
