import type { CalendarDate, CategoryId, Id, Paise } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { RuleViolationError, ValidationError } from "../../errors.js";
import {
  assertDirectionChangeable,
  assertDueNotBeforeDate,
  buildNewRecord,
  buildRecordChanges,
  buildRecordTransaction,
  type LendingRecord,
  lendingStatus,
  recordTransactionChanges,
  toLendingResponse,
  transactionIdsOf,
} from "./lending.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const LENDING = "6730f1a2b3c4d5e6f7a8b901" as CategoryId;
const date = (d: string) => d as CalendarDate;
const id = (n: number) => `6730f1a2b3c4d5e6f7a8b9${String(n).padStart(2, "0")}` as Id;

const record: LendingRecord = {
  id: id(1),
  userId: "user_1",
  person: "Rahul",
  direction: "lent",
  amount: 500_000 as Paise,
  date: date("2026-11-01"),
  dueDate: date("2026-11-20"),
  note: null,
  transactionId: id(2),
  repayments: [
    {
      id: id(3),
      amount: 200_000 as Paise,
      date: date("2026-11-10"),
      transactionId: id(4),
      idempotencyKey: null,
    },
  ],
  settledAt: null,
  version: 2,
};

describe("lendingStatus", () => {
  it("[FR-8.6] [FR-8.7] is open, overdue after the due date, or settled", () => {
    expect(lendingStatus(record, date("2026-11-20"))).toBe("open");
    expect(lendingStatus(record, date("2026-11-21"))).toBe("overdue");
    expect(lendingStatus({ ...record, amount: 200_000 as Paise }, date("2026-12-01"))).toBe(
      "settled",
    );
  });
});

describe("record checks", () => {
  it("[FR-9.4] a due date can't be before the record's date", () => {
    expect(() =>
      assertDueNotBeforeDate({ date: date("2026-11-02"), dueDate: date("2026-11-01") }),
    ).toThrow(ValidationError);
    expect(() => assertDueNotBeforeDate({ date: date("2026-11-02"), dueDate: null })).not.toThrow();
    expect(() =>
      assertDueNotBeforeDate({ date: date("2026-11-02"), dueDate: date("2026-11-02") }),
    ).not.toThrow();
  });

  it("[FR-8.12] direction can change only without repayments", () => {
    expect(() => assertDirectionChangeable(record, "borrowed")).toThrow(RuleViolationError);
    expect(() => assertDirectionChangeable(record, "lent")).not.toThrow();
    expect(() => assertDirectionChangeable(record, undefined)).not.toThrow();
    expect(() =>
      assertDirectionChangeable({ ...record, repayments: [] }, "borrowed"),
    ).not.toThrow();
  });
});

describe("building records", () => {
  it("[FR-8.1] a new record starts open with no repayments and no due date unless given", () => {
    const made = buildNewRecord(
      "user_1",
      { person: "Asha", direction: "borrowed", amount: 1 as Paise, date: date("2026-11-24") },
      { id: id(5), transactionId: id(6), now: NOW },
    );
    expect(made).toMatchObject({
      id: id(5),
      transactionId: id(6),
      dueDate: null,
      note: null,
      repayments: [],
      settledAt: null,
      idempotencyKey: null,
      version: 1,
    });
  });

  it("[FR-8.6] [FR-8.10] an edit writes its fields and the settled time that follows", () => {
    expect(buildRecordChanges(record, { version: 2, amount: 200_000 as Paise }, NOW)).toEqual({
      amount: 200_000,
      settledAt: NOW,
      updatedAt: NOW,
    });
    expect(buildRecordChanges(record, { version: 2, dueDate: null }, NOW)).toEqual({
      dueDate: null,
      settledAt: null,
      updatedAt: NOW,
    });
  });

  it("[FR-8.8] [FR-8.10] the record's transaction follows its direction, amount, date, person and note", () => {
    expect(buildRecordTransaction(record, { categoryId: LENDING, now: NOW })).toMatchObject({
      type: "expense",
      amount: 500_000,
      categoryId: LENDING,
      date: "2026-11-01",
      payee: "Rahul",
      source: { kind: "lending" },
    });
    const borrowed = { ...record, direction: "borrowed" as const, note: "Bus" };
    expect(recordTransactionChanges(borrowed, NOW)).toEqual({
      type: "income",
      amount: 500_000,
      date: "2026-11-01",
      payee: "Rahul",
      note: "Bus",
      updatedAt: NOW,
    });
  });

  it("[FR-8.14] owns its own transaction and each repayment's", () => {
    expect(transactionIdsOf(record)).toEqual([id(2), id(4)]);
  });
});

describe("toLendingResponse", () => {
  it("[FR-8.5] shows what's repaid and remains, with no userId", () => {
    const response = toLendingResponse({ ...record, settledAt: NOW }, date("2026-11-24"));
    expect(response).toMatchObject({ totalRepaid: 200_000, remaining: 300_000, status: "overdue" });
    expect(response.settledAt).toBe("2026-11-24T10:00:00.000Z");
    expect(response).not.toHaveProperty("userId");
  });
});
