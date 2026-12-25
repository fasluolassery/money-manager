import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type AuthTestContext, createAuthTestContext } from "../../test-support/auth-app.js";
import { buildGoalDocument, buildObjectId } from "../../test-support/builders.js";

const DOCUMENT_VALIDATION_FAILURE = 121;

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext();
});

afterEach(async () => {
  await ctx.close();
});

describe("goals validator", () => {
  it("[FR-6.1] [FR-6.2] refuses a goal or contribution inserted directly with bad data", async () => {
    const goals = ctx.db.db.collection("goals");
    const contribution = {
      _id: buildObjectId(),
      amount: 100_000,
      date: "2026-11-10",
      idempotencyKey: null,
    };
    await expect(
      goals.insertOne(buildGoalDocument({ contributions: [contribution] })),
    ).resolves.toMatchObject({ acknowledged: true });
    const invalid: Record<string, unknown>[] = [
      { name: "" },
      { targetAmount: 0 },
      { targetAmount: 2.5 },
      { deadline: "31/12/2026" },
      { icon: "🎯" },
      { icon: undefined },
      { colour: "red" },
      { colour: undefined },
      { contributions: [{ ...contribution, amount: 0 }] },
      { contributions: [{ amount: 100 }] },
    ];
    for (const override of invalid) {
      await expect(goals.insertOne(buildGoalDocument(override as never))).rejects.toMatchObject({
        code: DOCUMENT_VALIDATION_FAILURE,
      });
    }
  });
});
