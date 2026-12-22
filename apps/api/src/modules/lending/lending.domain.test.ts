import type { CalendarDate, Id, Paise } from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { RuleViolationError } from "../../errors.js";
import {
  checkAmountChange,
  checkRepayment,
  isOverdue,
  isSettled,
  type LendingRecord,
  type Repayment,
  remainingAmount,
  settledAtAfterChange,
  totalRepaid,
  transactionTypeFor,
} from "./lending.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const EARLIER = new Date("2026-11-01T10:00:00.000Z");
const paise = (n: number) => n as Paise;
const date = (d: string) => d as CalendarDate;
const repayment = (id: string, amount: number, on = "2026-11-10"): Repayment => ({
  id: id as Id,
  amount: paise(amount),
  date: date(on),
  transactionId: `${id}-tx` as Id,
  idempotencyKey: null,
});

/** Rahul borrowed ₹5,000 on 1 Nov, due 20 Nov, and has paid back ₹2,000 so far. */
const record = (overrides: Partial<LendingRecord> = {}): LendingRecord => ({
  id: "6730f1a2b3c4d5e6f7a8b9d1" as Id,
  userId: "user_1",
  person: "Rahul",
  direction: "lent",
  amount: paise(500_000),
  date: date("2026-11-01"),
  dueDate: date("2026-11-20"),
  note: null,
  transactionId: "6730f1a2b3c4d5e6f7a8b9d2" as Id,
  repayments: [repayment("r1", 150_000), repayment("r2", 50_000)],
  settledAt: null,
  version: 1,
  ...overrides,
});

describe("amounts", () => {
  it("[FR-8.5] shows the original amount, the total repaid and what remains", () => {
    expect(totalRepaid(record())).toBe(200_000);
    expect(remainingAmount(record())).toBe(300_000);
    expect(remainingAmount(record({ repayments: [] }))).toBe(500_000);
  });

  it("[FR-8.6] is settled once nothing remains", () => {
    expect(isSettled(record())).toBe(false);
    expect(isSettled(record({ repayments: [repayment("r1", 500_000)] }))).toBe(true);
  });
});

describe("isOverdue", () => {
  it("[FR-8.7] is overdue past its due date while not settled", () => {
    expect(isOverdue(record(), date("2026-11-21"))).toBe(true);
    expect(isOverdue(record(), date("2026-11-20"))).toBe(false);
    expect(isOverdue(record({ dueDate: null }), date("2027-01-01"))).toBe(false);
    const settled = record({ repayments: [repayment("r1", 500_000)] });
    expect(isOverdue(settled, date("2026-12-01"))).toBe(false);
  });
});

describe("checkRepayment", () => {
  it("[FR-8.4] accepts up to the amount remaining and refuses more", () => {
    expect(() => checkRepayment(record(), paise(300_000))).not.toThrow();
    expect(() => checkRepayment(record(), paise(300_001))).toThrow(RuleViolationError);
  });

  it("[FR-8.4] editing a repayment leaves its own amount out of the check", () => {
    expect(() => checkRepayment(record(), paise(450_000), "r1" as Id)).not.toThrow();
    expect(() => checkRepayment(record(), paise(450_001), "r1" as Id)).toThrow(
      "A repayment can't be more than the amount left.",
    );
  });
});

describe("checkAmountChange", () => {
  it("[FR-8.11] the amount can go down to the total repaid, not below", () => {
    expect(() => checkAmountChange(record(), paise(200_000))).not.toThrow();
    expect(() => checkAmountChange(record(), paise(199_999))).toThrow(RuleViolationError);
  });
});

describe("transactionTypeFor", () => {
  it("[FR-8.8] follows the table in Spec Rule 8", () => {
    expect(transactionTypeFor("lent", "record")).toBe("expense");
    expect(transactionTypeFor("lent", "repayment")).toBe("income");
    expect(transactionTypeFor("borrowed", "record")).toBe("income");
    expect(transactionTypeFor("borrowed", "repayment")).toBe("expense");
  });
});

describe("settledAtAfterChange", () => {
  it("[FR-8.6] settles when the last repayment arrives and keeps the first settled time", () => {
    const paidUp = record({ repayments: [repayment("r1", 500_000)] });
    expect(settledAtAfterChange(paidUp, NOW)).toBe(NOW);
    expect(settledAtAfterChange({ ...paidUp, settledAt: EARLIER }, NOW)).toBe(EARLIER);
  });

  it("[FR-8.6] opens again when an edit brings the remaining amount back above zero", () => {
    const edited = record({ repayments: [repayment("r1", 400_000)], settledAt: EARLIER });
    expect(settledAtAfterChange(edited, NOW)).toBeNull();
  });
});

// ─── Properties (DESIGN 10.8) ────────────────────────────────────────────────

const amount = fc.integer({ min: 1, max: 10_000_000 });

/** A record and the repayments that were accepted one by one against it. */
const recordWithRepayments = fc
  .tuple(amount, fc.array(amount, { maxLength: 12 }))
  .map(([original, tries]) => {
    let built = record({ amount: paise(original), repayments: [] });
    tries.forEach((tried, i) => {
      try {
        checkRepayment(built, paise(tried));
        built = { ...built, repayments: [...built.repayments, repayment(`r${i}`, tried)] };
      } catch {
        // refused: the record stays as it was
      }
    });
    return built;
  });

describe("lending properties", () => {
  it("[FR-8.4] [FR-8.5] accepted repayments never take the remaining amount below zero", () => {
    fc.assert(
      fc.property(recordWithRepayments, (built) => {
        const remaining = remainingAmount(built);
        expect(remaining).toBeGreaterThanOrEqual(0);
        expect(remaining + totalRepaid(built)).toBe(built.amount);
        expect(isSettled(built)).toBe(remaining === 0);
      }),
    );
  });

  it("[FR-8.4] a repayment is accepted exactly when it fits what remains", () => {
    fc.assert(
      fc.property(recordWithRepayments, amount, (built, tried) => {
        const accepted = (() => {
          try {
            checkRepayment(built, paise(tried));
            return true;
          } catch {
            return false;
          }
        })();
        expect(accepted).toBe(tried <= remainingAmount(built));
      }),
    );
  });

  it("[FR-8.4] any existing repayment can be saved again unchanged", () => {
    fc.assert(
      fc.property(recordWithRepayments, (built) => {
        for (const existing of built.repayments) {
          expect(() => checkRepayment(built, existing.amount, existing.id)).not.toThrow();
        }
      }),
    );
  });

  it("[FR-8.11] the amount can change to anything at or above the total repaid", () => {
    fc.assert(
      fc.property(recordWithRepayments, amount, (built, next) => {
        const change = () => checkAmountChange(built, paise(next));
        if (next >= totalRepaid(built)) expect(change).not.toThrow();
        else expect(change).toThrow(RuleViolationError);
      }),
    );
  });

  it("[FR-8.8] a record and its repayments always go in opposite directions", () => {
    fc.assert(
      fc.property(fc.constantFrom("lent" as const, "borrowed" as const), (direction) => {
        expect(transactionTypeFor(direction, "record")).not.toBe(
          transactionTypeFor(direction, "repayment"),
        );
      }),
    );
  });
});
