import { describe, expect, it } from "vitest";
import { MAX_AMOUNT_PAISE } from "../money.js";
import { VALIDATION_MESSAGES as M } from "./common.js";
import {
  createTransactionBodySchema,
  listTransactionsQuerySchema,
  TRANSACTION_PAGE_SIZE,
  transactionResponseSchema,
  transactionVersionBodySchema,
  trashedTransactionResponseSchema,
  updateTransactionBodySchema,
} from "./transactions.js";

const CATEGORY_ID = "6730f1a2b3c4d5e6f7a8b9c0";
const VALID = { type: "expense", amount: 12550, categoryId: CATEGORY_ID, date: "2026-11-24" };

function messages(body: unknown): string[] {
  const result = createTransactionBodySchema.safeParse(body);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("createTransactionBodySchema", () => {
  it("[FR-4.5] needs only the type, amount, category and date; payee and note are optional", () => {
    expect(createTransactionBodySchema.parse(VALID)).toEqual(VALID);
  });

  it("[FR-4.2] accepts expense and income and nothing else", () => {
    expect(createTransactionBodySchema.safeParse({ ...VALID, type: "income" }).success).toBe(true);
    expect(createTransactionBodySchema.safeParse({ ...VALID, type: "transfer" }).success).toBe(
      false,
    );
  });

  it("[FR-4.10] [FR-9.1] rejects zero, a fraction of a paisa and more than ₹1,00,00,000", () => {
    expect(messages({ ...VALID, amount: 0 })).toEqual([M.amountTooSmall]);
    expect(messages({ ...VALID, amount: 125.5 })).toEqual([M.amountNotWhole]);
    expect(messages({ ...VALID, amount: MAX_AMOUNT_PAISE + 1 })).toEqual([M.amountTooLarge]);
    expect(messages({ ...VALID, amount: MAX_AMOUNT_PAISE })).toEqual([]);
  });

  it("[FR-4.12] rejects a payee over 100 and a note over 500 characters", () => {
    expect(messages({ ...VALID, payee: "p".repeat(101) })).toEqual([M.payee.tooLong]);
    expect(messages({ ...VALID, note: "n".repeat(501) })).toEqual([M.note.tooLong]);
    expect(messages({ ...VALID, payee: "p".repeat(100), note: "n".repeat(500) })).toEqual([]);
  });

  it("[FR-4.12] trims and normalizes text, and stores empty text as null", () => {
    const parsed = createTransactionBodySchema.parse({
      ...VALID,
      payee: "  Cafe\u0301 ",
      note: " ",
    });
    expect(parsed.payee).toBe("Café".normalize("NFC"));
    expect(parsed.note).toBeNull();
  });

  it("[FR-4.14] accepts a UUID idempotency key and rejects anything else", () => {
    const retryUuid = "3b241101-e2bb-4255-8caf-4136c566a962";
    expect(
      createTransactionBodySchema.safeParse({ ...VALID, idempotencyKey: retryUuid }).success,
    ).toBe(true);
    expect(messages({ ...VALID, idempotencyKey: "retry-1" })).toEqual([M.idempotencyKey]);
  });

  it("[FR-9.7] rejects a date that isn't a YYYY-MM-DD calendar date", () => {
    expect(messages({ ...VALID, date: "2026-11-24T10:00:00Z" })).toEqual([M.date]);
    expect(messages({ ...VALID, date: "2026-02-30" })).toEqual([M.date]);
  });

  it("rejects unknown fields, so a client can't set the source or owner", () => {
    expect(createTransactionBodySchema.safeParse({ ...VALID, userId: "u" }).success).toBe(false);
    expect(createTransactionBodySchema.safeParse({ ...VALID, source: {} }).success).toBe(false);
  });
});

describe("updateTransactionBodySchema", () => {
  it("[FR-9.10] requires the record's version", () => {
    expect(updateTransactionBodySchema.safeParse({ amount: 100 }).success).toBe(false);
    expect(updateTransactionBodySchema.safeParse({ version: 1, amount: 100 }).success).toBe(true);
  });

  it("[FR-4.4] accepts a type switch together with a category", () => {
    const body = { version: 2, type: "income", categoryId: CATEGORY_ID };
    expect(updateTransactionBodySchema.parse(body)).toEqual(body);
  });

  it("[FR-4.12] lets payee and note be cleared with null or empty text", () => {
    expect(updateTransactionBodySchema.parse({ version: 1, payee: null, note: "" })).toEqual({
      version: 1,
      payee: null,
      note: null,
    });
  });
});

describe("listTransactionsQuerySchema", () => {
  it("defaults the page size to 50 and caps it at 100 (DESIGN 6.3)", () => {
    expect(listTransactionsQuerySchema.parse({}).limit).toBe(TRANSACTION_PAGE_SIZE.default);
    expect(listTransactionsQuerySchema.parse({ limit: "100" }).limit).toBe(100);
    expect(listTransactionsQuerySchema.safeParse({ limit: "101" }).success).toBe(false);
    expect(listTransactionsQuerySchema.safeParse({ limit: "0" }).success).toBe(false);
  });
});

describe("transactionResponseSchema", () => {
  it("[FR-9.6] carries the currency and no internal fields", () => {
    const keys = Object.keys(transactionResponseSchema.shape);
    expect(keys).toContain("currency");
    for (const internal of ["userId", "idempotencyKey", "_id", "deletedAt"]) {
      expect(keys).not.toContain(internal);
    }
  });
});

describe("transactionVersionBodySchema", () => {
  it("[FR-9.25] [FR-9.26] needs the record's version and nothing else", () => {
    expect(transactionVersionBodySchema.safeParse({ version: 3 }).success).toBe(true);
    expect(transactionVersionBodySchema.safeParse({}).success).toBe(false);
    expect(transactionVersionBodySchema.safeParse({ version: 3, deletedAt: null }).success).toBe(
      false,
    );
  });
});

describe("trashedTransactionResponseSchema", () => {
  it("[FR-9.25] adds when the transaction was moved to the Trash", () => {
    expect(Object.keys(trashedTransactionResponseSchema.shape)).toContain("deletedAt");
  });
});
