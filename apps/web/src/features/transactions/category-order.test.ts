import type { CategoryId, CategoryResponse } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { orderCategoriesForAdd } from "./category-order.js";

const category = (id: string, name: string, type: CategoryResponse["type"], builtIn = false) =>
  ({ id, name, icon: "tag", colour: "slate", type, builtIn, version: 1 }) as CategoryResponse;

const CATEGORIES = [
  category("a", "Food", "expense"),
  category("b", "Bills", "expense"),
  category("c", "Transport", "expense"),
  category("d", "Salary", "income"),
  category("e", "Lending", "both", true),
];
const used = (...ids: string[]) =>
  ids.map((categoryId) => ({ categoryId: categoryId as CategoryId }));

describe("orderCategoriesForAdd", () => {
  it("[FR-4.8] shows only categories of the selected type, never Lending", () => {
    expect(orderCategoriesForAdd(CATEGORIES, "income", []).map((c) => c.name)).toEqual(["Salary"]);
    expect(orderCategoriesForAdd(CATEGORIES, "expense", []).map((c) => c.name)).not.toContain(
      "Lending",
    );
  });

  it("[FR-4.8] puts the most recently used first, then the rest alphabetically", () => {
    const ordered = orderCategoriesForAdd(CATEGORIES, "expense", used("c", "a", "c"));
    expect(ordered.map((c) => c.name)).toEqual(["Transport", "Food", "Bills"]);
  });

  it("[FR-4.8] is alphabetical when nothing has been used yet", () => {
    expect(orderCategoriesForAdd(CATEGORIES, "expense", []).map((c) => c.name)).toEqual([
      "Bills",
      "Food",
      "Transport",
    ]);
  });
});
