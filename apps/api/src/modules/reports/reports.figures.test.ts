import { type Month, type Paise, sumPaise } from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type CategorySpent,
  compareSpending,
  monthTotals,
  spendingByCategory,
  trendSpending,
} from "./reports.domain.js";

const paise = (value: number) => value as Paise;
const month = (value: string) => value as Month;
const spent = (categoryId: string, value: number): CategorySpent => ({
  categoryId,
  spent: paise(value),
});

describe("monthTotals", () => {
  it("[FR-9.19] [FR-5.12] spent is the expense total and left over is income − spent", () => {
    expect(monthTotals({ income: paise(5_500_000), expense: paise(1_845_000) })).toEqual({
      spent: 1_845_000,
      income: 5_500_000,
      leftOver: 3_655_000,
    });
  });

  it("[FR-9.19] left over can be negative", () => {
    expect(monthTotals({ income: paise(0), expense: paise(25_000) }).leftOver).toBe(-25_000);
  });
});

describe("spendingByCategory", () => {
  it("[FR-5.11] [FR-9.24] ranks categories by spent with whole-percent shares", () => {
    const rows = [spent("rent", 500_000), spent("food", 620_000), spent("bus", 210_000)];
    expect(spendingByCategory(rows)).toEqual([
      { categoryId: "food", spent: 620_000, share: 47 },
      { categoryId: "rent", spent: 500_000, share: 38 },
      { categoryId: "bus", spent: 210_000, share: 16 },
    ]);
  });

  it("[FR-9.24] lets rounded shares add up to more or less than 100", () => {
    const shares = spendingByCategory([spent("a", 1), spent("b", 1), spent("c", 1)]);
    expect(shares.map((row) => row.share)).toEqual([33, 33, 33]);
  });

  it("[FR-5.11] leaves out categories with nothing spent and breaks ties by id", () => {
    const rows = [spent("b", 100), spent("zero", 0), spent("a", 100)];
    expect(spendingByCategory(rows).map((row) => row.categoryId)).toEqual(["a", "b"]);
  });

  it("[FR-5.11] is empty when nothing was spent", () => {
    expect(spendingByCategory([])).toEqual([]);
  });
});

const amount = fc.integer({ min: 0, max: 1_000_000_000 }).map(paise);
const categoryRows = fc.uniqueArray(
  fc.record({ categoryId: fc.constantFrom("a", "b", "c", "d", "e", "f"), spent: amount }),
  { selector: (row) => row.categoryId, maxLength: 6 },
);

describe("category figure invariants", () => {
  it("[FR-9.19] [FR-9.24] shares stay within 0–100 and keep the ranking by spent", () => {
    fc.assert(
      fc.property(categoryRows, (rows) => {
        const shares = spendingByCategory(rows);
        const total = sumPaise(shares.map((row) => row.spent));
        expect(total).toBe(sumPaise(rows.map((row) => row.spent)));
        shares.forEach((row, index) => {
          expect(row.share >= 0 && row.share <= 100).toBe(true);
          if (index > 0) expect((shares[index - 1] as CategorySpent).spent >= row.spent).toBe(true);
        });
        const roundingDrift = Math.abs(sumPaise(shares.map((row) => paise(row.share))) - 100);
        if (shares.length > 0) expect(roundingDrift <= shares.length).toBe(true);
      }),
    );
  });

  it("[FR-5.16] [FR-9.23] the comparison keeps all the spending and each change adds up", () => {
    fc.assert(
      fc.property(categoryRows, categoryRows, (current, previous) => {
        const rows = compareSpending(current, previous);
        expect(sumPaise(rows.map((row) => row.spent))).toBe(sumPaise(current.map((r) => r.spent)));
        expect(sumPaise(rows.map((row) => row.previousSpent))).toBe(
          sumPaise(previous.map((r) => r.spent)),
        );
        for (const row of rows) expect(row.change).toBe(row.spent - row.previousSpent);
      }),
    );
  });
});

describe("compareSpending", () => {
  it("[FR-5.16] pairs each category's spending in both ranges", () => {
    const current = [spent("food", 620_000), spent("rent", 500_000)];
    const previous = [spent("food", 580_000), spent("rent", 500_000), spent("bus", 240_000)];
    expect(compareSpending(current, previous)).toEqual([
      { categoryId: "food", spent: 620_000, previousSpent: 580_000, change: 40_000 },
      { categoryId: "rent", spent: 500_000, previousSpent: 500_000, change: 0 },
      { categoryId: "bus", spent: 0, previousSpent: 240_000, change: -240_000 },
    ]);
  });

  it("[FR-5.16] treats a category new this month as 0 before and drops ones never spent", () => {
    expect(compareSpending([spent("gift", 100), spent("none", 0)], [spent("none", 0)])).toEqual([
      { categoryId: "gift", spent: 100, previousSpent: 0, change: 100 },
    ]);
  });

  it("[FR-5.16] ranks ties in the chosen range by the earlier range", () => {
    const rows = compareSpending([spent("a", 100), spent("b", 100)], [spent("b", 50)]);
    expect(rows.map((row) => row.categoryId)).toEqual(["b", "a"]);
  });
});

describe("trendSpending", () => {
  it("[FR-5.15] fills months without spending with 0, in month order", () => {
    const months = [month("2026-10"), month("2026-11"), month("2026-12")];
    const rows = [
      { month: month("2026-12"), spent: paise(300) },
      { month: month("2026-10"), spent: paise(100) },
    ];
    expect(trendSpending(months, rows)).toEqual([
      { month: "2026-10", spent: 100 },
      { month: "2026-11", spent: 0 },
      { month: "2026-12", spent: 300 },
    ]);
  });
});
