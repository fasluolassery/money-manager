import { type CategoryId, RULE_MESSAGES } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { RuleViolationError } from "../../errors.js";
import {
  assertDeletable,
  assertEditable,
  assertMoveTarget,
  assertTypeChangeAllowed,
  buildCategoryChanges,
  buildNewCategory,
  categoryNameLower,
  changesType,
  DEFAULT_CATEGORIES,
  toCategoryResponse,
} from "./categories.domain.js";

describe("DEFAULT_CATEGORIES", () => {
  it("[FR-5.4] has the 8 expense categories with their icons and colours", () => {
    const expense = DEFAULT_CATEGORIES.filter((c) => c.type === "expense");
    expect(expense.map((c) => `${c.name}: ${c.colour} ${c.icon}`)).toEqual([
      "Food: orange burger",
      "Transport: blue bus",
      "Rent: violet house",
      "Bills: slate receipt",
      "Shopping: pink bag",
      "Health: teal heart",
      "Entertainment: green play",
      "Other: amber box",
    ]);
  });

  it("[FR-5.4] has the 2 income categories with their icons and colours", () => {
    const income = DEFAULT_CATEGORIES.filter((c) => c.type === "income");
    expect(income.map((c) => `${c.name}: ${c.colour} ${c.icon}`)).toEqual([
      "Salary: green briefcase",
      "Other income: teal wallet",
    ]);
  });

  it("[FR-5.4] [FR-8.9] has Lending as the only built-in category, of type both", () => {
    const builtIn = DEFAULT_CATEGORIES.filter((c) => c.builtIn);
    expect(builtIn).toEqual([
      { name: "Lending", icon: "exchange", colour: "plum", type: "both", builtIn: true },
    ]);
  });

  it("[FR-5.6] has names that stay unique when case is ignored", () => {
    const lowered = DEFAULT_CATEGORIES.map((c) => categoryNameLower(c.name));
    expect(new Set(lowered).size).toBe(DEFAULT_CATEGORIES.length);
  });
});

describe("categoryNameLower", () => {
  it("[FR-5.6] lowercases and normalizes to NFC", () => {
    expect(categoryNameLower("Other Income")).toBe("other income");
    expect(categoryNameLower("Cafe\u0301")).toBe("caf\u00e9");
  });
});

const NOW = new Date("2026-11-24T10:00:00.000Z");
const FOOD = {
  id: "6730f1a2b3c4d5e6f7a8b9c0" as CategoryId,
  name: "Food",
  icon: "burger" as const,
  colour: "orange" as const,
  type: "expense" as const,
  builtIn: false,
  version: 1,
};
const LENDING = {
  ...FOOD,
  id: "6730f1a2b3c4d5e6f7a8b9c1" as CategoryId,
  type: "both" as const,
  builtIn: true,
};

function ruleMessage(run: () => void): string | undefined {
  try {
    run();
  } catch (error) {
    if (error instanceof RuleViolationError) return error.message;
    throw error;
  }
  return undefined;
}

describe("buildNewCategory and buildCategoryChanges", () => {
  it("[FR-5.5] [FR-5.6] builds a user category with its lowercase name at version 1", () => {
    expect(
      buildNewCategory(
        "u",
        { name: "Café", icon: "coffee", colour: "amber", type: "expense" },
        NOW,
      ),
    ).toEqual({
      userId: "u",
      name: "Café",
      nameLower: "café",
      icon: "coffee",
      colour: "amber",
      type: "expense",
      builtIn: false,
      idempotencyKey: null,
      createdAt: NOW,
      updatedAt: NOW,
      version: 1,
    });
  });

  it("[FR-5.6] carries a new lowercase name with a rename, and only what was sent", () => {
    expect(buildCategoryChanges({ version: 1, name: "MEALS" }, NOW)).toEqual({
      name: "MEALS",
      nameLower: "meals",
      updatedAt: NOW,
    });
    expect(
      buildCategoryChanges({ version: 1, icon: "cutlery", colour: "teal", type: "income" }, NOW),
    ).toEqual({
      icon: "cutlery",
      colour: "teal",
      type: "income",
      updatedAt: NOW,
    });
  });
});

describe("category rules", () => {
  it("[FR-8.9] [FR-5.3] lets Lending change its icon and colour but not its name or type", () => {
    expect(
      ruleMessage(() => assertEditable(LENDING, { version: 1, icon: "coins", colour: "amber" })),
    ).toBeUndefined();
    expect(ruleMessage(() => assertEditable(LENDING, { version: 1, name: "Loans" }))).toBe(
      RULE_MESSAGES.lendingCategoryLocked,
    );
    expect(ruleMessage(() => assertEditable(LENDING, { version: 1, type: "income" }))).toBe(
      RULE_MESSAGES.lendingCategoryLocked,
    );
    expect(ruleMessage(() => assertEditable(FOOD, { version: 1, name: "Meals" }))).toBeUndefined();
  });

  it("[FR-8.9] refuses to delete Lending and allows any other category", () => {
    expect(ruleMessage(() => assertDeletable(LENDING))).toBe(RULE_MESSAGES.lendingCategoryLocked);
    expect(ruleMessage(() => assertDeletable(FOOD))).toBeUndefined();
  });

  it("[FR-5.7] locks the type only when the category is in use and the type really changes", () => {
    expect(changesType(FOOD, { version: 1, type: "income" })).toBe(true);
    expect(changesType(FOOD, { version: 1, type: "expense" })).toBe(false);
    expect(changesType(FOOD, { version: 1, name: "Meals" })).toBe(false);
    expect(ruleMessage(() => assertTypeChangeAllowed(true))).toBe(RULE_MESSAGES.categoryTypeLocked);
    expect(ruleMessage(() => assertTypeChangeAllowed(false))).toBeUndefined();
  });

  it("[FR-5.8] needs a move target of the same type that isn't the category itself", () => {
    const rent = { ...FOOD, id: "6730f1a2b3c4d5e6f7a8b9c2" as CategoryId };
    const salary = { ...rent, type: "income" as const };
    expect(ruleMessage(() => assertMoveTarget(FOOD, rent))).toBeUndefined();
    expect(ruleMessage(() => assertMoveTarget(FOOD, null))).toBe(RULE_MESSAGES.categoryNotFound);
    expect(ruleMessage(() => assertMoveTarget(FOOD, FOOD))).toBe(RULE_MESSAGES.moveTargetSame);
    expect(ruleMessage(() => assertMoveTarget(FOOD, salary))).toBe(RULE_MESSAGES.moveTargetType);
    expect(ruleMessage(() => assertMoveTarget(FOOD, LENDING))).toBe(RULE_MESSAGES.moveTargetType);
  });

  it("leaves internal fields out of the response (DESIGN 6.6)", () => {
    expect(toCategoryResponse(FOOD)).toEqual(FOOD);
  });
});
