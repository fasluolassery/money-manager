import type { CalendarDate, Paise } from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type BalanceTransaction,
  balanceFromTotals,
  calculateBalance,
  countsTowardBalance,
} from "./reports.domain.js";

const paise = (value: number) => value as Paise;
const date = (value: string) => value as CalendarDate;
const OPENING = date("2026-11-01");

function tx(overrides: Partial<BalanceTransaction> = {}): BalanceTransaction {
  return { type: "expense", amount: paise(1000), date: OPENING, deletedAt: null, ...overrides };
}

describe("calculateBalance", () => {
  it("[FR-9.13] is the opening balance plus income minus expenses", () => {
    const transactions = [
      tx({ type: "income", amount: paise(500_000) }),
      tx({ amount: paise(12_550) }),
    ];
    expect(calculateBalance(paise(100_000), OPENING, transactions)).toBe(587_450);
  });

  it("[FR-9.15] ignores transactions dated before the opening balance date", () => {
    const transactions = [tx({ date: date("2026-10-31"), amount: paise(9_999) }), tx()];
    expect(calculateBalance(paise(0), OPENING, transactions)).toBe(-1000);
  });

  it("[FR-9.17] ignores trashed transactions", () => {
    const transactions = [tx({ deletedAt: new Date("2026-11-20T00:00:00Z") }), tx()];
    expect(calculateBalance(paise(5000), OPENING, transactions)).toBe(4000);
  });

  it("[FR-9.16] can go negative", () => {
    expect(calculateBalance(paise(-250_000), OPENING, [tx({ amount: paise(1) })])).toBe(-250_001);
  });

  it("[FR-9.13] is the opening balance when nothing counts", () => {
    expect(calculateBalance(paise(42), OPENING, [])).toBe(42);
  });
});

const amount = fc.integer({ min: 1, max: 1_000_000_000 }).map(paise);
const anyDate = fc
  .date({ min: new Date("2020-01-01"), max: new Date("2030-12-31"), noInvalidDate: true })
  .map((value) => date(value.toISOString().slice(0, 10)));
const transaction = fc.record({
  type: fc.constantFrom("income" as const, "expense" as const),
  amount,
  date: anyDate,
  deletedAt: fc.option(fc.constant(new Date("2026-11-20T00:00:00Z")), { nil: null }),
});

describe("balance invariants", () => {
  it("[FR-9.13] [FR-9.17] equals the formula over exactly the counted transactions", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
        anyDate,
        fc.array(transaction),
        (opening, openingDate, list) => {
          const counted = list.filter((t) => t.deletedAt === null && t.date >= openingDate);
          const signed = counted.reduce(
            (sum, t) => sum + (t.type === "income" ? t.amount : -t.amount),
            0,
          );
          expect(calculateBalance(paise(opening), openingDate, list)).toBe(opening + signed);
        },
      ),
    );
  });

  it("[FR-9.15] never changes when a transaction before the opening date is added", () => {
    fc.assert(
      fc.property(fc.array(transaction), amount, (list, extra) => {
        const before = tx({ amount: extra, date: date("2019-12-31") });
        const opening = paise(0);
        expect(calculateBalance(opening, date("2020-01-01"), [...list, before])).toBe(
          calculateBalance(opening, date("2020-01-01"), list),
        );
      }),
    );
  });

  it("[FR-9.13] gives the same result from totals as from the list", () => {
    fc.assert(
      fc.property(fc.array(transaction), (list) => {
        const counted = list.filter((t) => countsTowardBalance(t, OPENING));
        const income = counted.filter((t) => t.type === "income").reduce((s, t) => s + t.amount, 0);
        const expense = counted
          .filter((t) => t.type === "expense")
          .reduce((s, t) => s + t.amount, 0);
        expect(
          balanceFromTotals(paise(0), { income: paise(income), expense: paise(expense) }),
        ).toBe(calculateBalance(paise(0), OPENING, list));
      }),
    );
  });
});
