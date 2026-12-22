import { randomUUID } from "node:crypto";
import {
  type CalendarDate,
  type CategoryId,
  type CreateTransactionBody,
  type Id,
  type Paise,
  RULE_MESSAGES,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { RuleViolationError, ValidationError } from "../../errors.js";
import {
  assertCategoryFits,
  assertDateNotInFuture,
  assertInTrash,
  assertManual,
  buildNewTransaction,
  buildTransactionChanges,
  changesCategoryOrType,
  type Transaction,
  toTransactionResponse,
  toTrashedTransactionResponse,
} from "./transactions.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const date = (value: string) => value as CalendarDate;
const CATEGORY_ID = "6730f1a2b3c4d5e6f7a8b9c0" as CategoryId;

const BODY: CreateTransactionBody = {
  type: "expense",
  amount: 12550 as Paise,
  categoryId: CATEGORY_ID,
  date: date("2026-11-24"),
};

function buildTransaction(overrides: Partial<Transaction> = {}): Transaction {
  return {
    id: "6730f1a2b3c4d5e6f7a8b9c1" as Id,
    userId: "user_1",
    type: "expense",
    amount: 12550 as Paise,
    currency: "INR",
    categoryId: CATEGORY_ID,
    date: date("2026-11-24"),
    payee: null,
    note: null,
    source: { kind: "manual" },
    deletedAt: null,
    version: 1,
    ...overrides,
  };
}

function ruleMessage(run: () => void): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof RuleViolationError) return error.message;
    throw error;
  }
  return undefined;
}

describe("assertDateNotInFuture", () => {
  it("[FR-4.11] [FR-9.3] accepts today and earlier days", () => {
    expect(() => assertDateNotInFuture(date("2026-11-24"), date("2026-11-24"))).not.toThrow();
    expect(() => assertDateNotInFuture(date("2025-01-01"), date("2026-11-24"))).not.toThrow();
  });

  it("[FR-4.11] [FR-9.3] rejects tomorrow as a field error on the date", () => {
    try {
      assertDateNotInFuture(date("2026-11-25"), date("2026-11-24"));
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect((error as ValidationError).details).toEqual([
        { field: "date", message: VALIDATION_MESSAGES.dateInFuture },
      ]);
    }
  });
});

describe("assertCategoryFits", () => {
  it("[FR-5.2] accepts a category of the transaction's type", () => {
    expect(
      ruleMessage(() => assertCategoryFits({ type: "expense", builtIn: false }, "expense")),
    ).toBeUndefined();
    expect(
      ruleMessage(() => assertCategoryFits({ type: "income", builtIn: false }, "income")),
    ).toBeUndefined();
  });

  it("[FR-4.4] rejects a category of the other type", () => {
    expect(
      ruleMessage(() => assertCategoryFits({ type: "income", builtIn: false }, "expense")),
    ).toBe(RULE_MESSAGES.categoryTypeMismatch);
    expect(
      ruleMessage(() => assertCategoryFits({ type: "expense", builtIn: false }, "income")),
    ).toBe(RULE_MESSAGES.categoryTypeMismatch);
  });

  it("[FR-4.3] rejects the built-in Lending category for both types", () => {
    for (const type of ["expense", "income"] as const) {
      expect(ruleMessage(() => assertCategoryFits({ type: "both", builtIn: true }, type))).toBe(
        RULE_MESSAGES.lendingCategoryManual,
      );
    }
  });

  it("rejects a category that doesn't exist for this user", () => {
    expect(ruleMessage(() => assertCategoryFits(null, "expense"))).toBe(
      RULE_MESSAGES.categoryNotFound,
    );
  });
});

describe("assertManual", () => {
  it("[FR-5.1] lets manual transactions be edited and refuses bill and lending ones", () => {
    expect(ruleMessage(() => assertManual({ source: { kind: "manual" } }))).toBeUndefined();
    for (const kind of ["bill", "lending"] as const) {
      expect(ruleMessage(() => assertManual({ source: { kind } }))).toBe(
        RULE_MESSAGES.transactionNotManual,
      );
    }
  });
});

describe("buildNewTransaction", () => {
  it("[FR-4.5] [FR-9.6] starts a manual INR transaction at version 1 with empty text as null", () => {
    expect(buildNewTransaction("user_1", BODY, NOW)).toEqual({
      userId: "user_1",
      type: "expense",
      amount: 12550,
      currency: "INR",
      categoryId: CATEGORY_ID,
      date: "2026-11-24",
      payee: null,
      note: null,
      source: { kind: "manual" },
      deletedAt: null,
      idempotencyKey: null,
      createdAt: NOW,
      updatedAt: NOW,
      version: 1,
    });
  });

  it("[FR-4.14] keeps the retry key, payee and note when sent", () => {
    const retryId = randomUUID();
    const built = buildNewTransaction(
      "user_1",
      { ...BODY, payee: "Cafe", note: "Lunch", idempotencyKey: retryId },
      NOW,
    );
    expect(built).toMatchObject({ payee: "Cafe", note: "Lunch", idempotencyKey: retryId });
  });

  it("[FR-9.1] stores the amount exactly as the integer paise it was given", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 1_000_000_000 }), (amount) => {
        const built = buildNewTransaction("u", { ...BODY, amount: amount as Paise }, NOW);
        expect(built.amount).toBe(amount);
        expect(Number.isInteger(built.amount)).toBe(true);
      }),
    );
  });
});

describe("buildTransactionChanges", () => {
  it("changes only the fields that were sent, and always the update time", () => {
    expect(buildTransactionChanges({ version: 3, amount: 500 as Paise }, NOW)).toEqual({
      amount: 500,
      updatedAt: NOW,
    });
  });

  it("[FR-4.12] clears payee and note when they're sent as null", () => {
    expect(buildTransactionChanges({ version: 1, payee: null, note: null }, NOW)).toEqual({
      payee: null,
      note: null,
      updatedAt: NOW,
    });
  });

  it("[FR-4.4] carries a type switch and its new category", () => {
    const changes = buildTransactionChanges(
      { version: 1, type: "income", categoryId: CATEGORY_ID, date: date("2026-11-01") },
      NOW,
    );
    expect(changes).toEqual({
      type: "income",
      categoryId: CATEGORY_ID,
      date: "2026-11-01",
      updatedAt: NOW,
    });
  });
});

describe("changesCategoryOrType", () => {
  it("[FR-4.4] is true only when the type or the category changes", () => {
    expect(changesCategoryOrType({ updatedAt: NOW, type: "income" })).toBe(true);
    expect(changesCategoryOrType({ updatedAt: NOW, categoryId: CATEGORY_ID })).toBe(true);
    expect(changesCategoryOrType({ updatedAt: NOW, amount: 1 as Paise, note: null })).toBe(false);
  });
});

describe("toTransactionResponse", () => {
  it("leaves out the owner and the trash date (DESIGN 6.6)", () => {
    const response = toTransactionResponse(buildTransaction({ payee: "Cafe" }));
    expect(response).toEqual({
      id: "6730f1a2b3c4d5e6f7a8b9c1",
      type: "expense",
      amount: 12550,
      currency: "INR",
      categoryId: CATEGORY_ID,
      date: "2026-11-24",
      payee: "Cafe",
      note: null,
      source: { kind: "manual" },
      version: 1,
    });
  });
});

describe("assertInTrash", () => {
  it("[FR-9.26] lets trashed transactions be restored or deleted, and refuses the rest", () => {
    expect(ruleMessage(() => assertInTrash({ deletedAt: NOW }))).toBeUndefined();
    expect(ruleMessage(() => assertInTrash({ deletedAt: null }))).toBe(
      RULE_MESSAGES.transactionNotInTrash,
    );
  });
});

describe("toTrashedTransactionResponse", () => {
  it("[FR-9.25] adds the deletion time as an ISO string", () => {
    const response = toTrashedTransactionResponse({ ...buildTransaction(), deletedAt: NOW });
    expect(response).toMatchObject({
      id: "6730f1a2b3c4d5e6f7a8b9c1",
      deletedAt: NOW.toISOString(),
    });
    expect(Object.keys(response)).not.toContain("userId");
  });
});
