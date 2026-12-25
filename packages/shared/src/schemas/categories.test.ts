import { describe, expect, it } from "vitest";
import {
  categoryResponseSchema,
  createCategoryBodySchema,
  deleteCategoryBodySchema,
  updateCategoryBodySchema,
} from "./categories.js";
import { VALIDATION_MESSAGES as M } from "./common.js";

const VALID = { name: "Groceries", icon: "basket", colour: "green", type: "expense" };

function messages(body: unknown): string[] {
  const result = createCategoryBodySchema.safeParse(body);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe("createCategoryBodySchema", () => {
  it("[FR-5.5] [FR-5.3] needs a name, an icon, a colour and a type", () => {
    expect(createCategoryBodySchema.parse(VALID)).toEqual(VALID);
    expect(createCategoryBodySchema.safeParse({ name: "Groceries" }).success).toBe(false);
  });

  it("[FR-5.2] accepts expense and income, never the built-in type both", () => {
    expect(createCategoryBodySchema.safeParse({ ...VALID, type: "income" }).success).toBe(true);
    expect(createCategoryBodySchema.safeParse({ ...VALID, type: "both" }).success).toBe(false);
  });

  it("[FR-5.3] rejects an icon or colour that isn't in the list", () => {
    for (const other of ["", "  ", "rocket", "🍔"]) {
      expect(messages({ ...VALID, icon: other }), other).toEqual([M.icon]);
      expect(messages({ ...VALID, colour: other }), other).toEqual([M.colour]);
    }
  });

  it("[FR-9.5] trims and normalizes the name and keeps it to 1–40 characters", () => {
    expect(createCategoryBodySchema.parse({ ...VALID, name: "  Cafe\u0301 " }).name).toBe(
      "Café".normalize("NFC"),
    );
    expect(messages({ ...VALID, name: " " })).toEqual([M.categoryName.empty]);
    expect(messages({ ...VALID, name: "x".repeat(41) })).toEqual([M.categoryName.tooLong]);
  });
});

describe("updateCategoryBodySchema and deleteCategoryBodySchema", () => {
  it("[FR-9.10] require the record's version", () => {
    expect(updateCategoryBodySchema.safeParse({ name: "Food" }).success).toBe(false);
    expect(
      updateCategoryBodySchema.safeParse({ version: 1, icon: "cutlery", colour: "teal" }).success,
    ).toBe(true);
    expect(deleteCategoryBodySchema.safeParse({}).success).toBe(false);
  });

  it("[FR-5.8] takes an optional category to move transactions to", () => {
    const body = { version: 1, moveToCategoryId: "6730f1a2b3c4d5e6f7a8b9c0" };
    expect(deleteCategoryBodySchema.parse(body)).toEqual(body);
  });
});

describe("categoryResponseSchema", () => {
  it("leaves out the owner, the lowercase name and the retry key (DESIGN 6.6)", () => {
    const keys = Object.keys(categoryResponseSchema.shape);
    for (const internal of ["userId", "nameLower", "idempotencyKey", "_id"]) {
      expect(keys).not.toContain(internal);
    }
  });
});
