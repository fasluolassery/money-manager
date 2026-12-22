import type { CalendarDate, CategoryId, Id, Paise } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { NotFoundError } from "../../errors.js";
import type { LendingRecord, Repayment } from "./lending.domain.js";
import {
  buildRepaymentTransaction,
  findRepayment,
  repaymentChanges,
  repaymentTransactionChanges,
  repaymentWithKey,
} from "./repayments.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const date = (d: string) => d as CalendarDate;
const repayment = (
  n: number,
  amount: number,
  on: string,
  key: string | null = null,
): Repayment => ({
  id: `r${n}` as Id,
  amount: amount as Paise,
  date: date(on),
  transactionId: `t${n}` as Id,
  idempotencyKey: key,
});
const record: LendingRecord = {
  id: "rec" as Id,
  userId: "user_1",
  person: "Rahul",
  direction: "lent",
  amount: 500_000 as Paise,
  date: date("2026-11-01"),
  dueDate: null,
  note: "Rent",
  transactionId: "t0" as Id,
  repayments: [repayment(1, 200_000, "2026-11-05", "key-1")],
  settledAt: null,
  version: 2,
};

describe("finding repayments", () => {
  it("[FR-8.10] [FR-8.13] finds a repayment by id, or 404", () => {
    expect(findRepayment(record, "r1" as Id).amount).toBe(200_000);
    expect(() => findRepayment(record, "r9" as Id)).toThrow(NotFoundError);
  });

  it("[FR-8.3] finds the repayment saved with a retry key", () => {
    expect(repaymentWithKey(record, "key-1")?.id).toBe("r1");
    expect(repaymentWithKey(record, "key-2")).toBeUndefined();
    expect(repaymentWithKey(record, undefined)).toBeUndefined();
  });
});

describe("repaymentChanges", () => {
  it("[FR-8.5] [FR-8.6] sorts repayments oldest first and settles when nothing remains", () => {
    const later = repayment(2, 300_000, "2026-11-03");
    const changes = repaymentChanges(record, [...record.repayments, later], NOW);
    expect(changes.repayments?.map((r) => r.id)).toEqual(["r2", "r1"]);
    expect(changes.settledAt).toBe(NOW);
    expect(repaymentChanges({ ...record, settledAt: NOW }, [], NOW).settledAt).toBeNull();
  });
});

describe("repayment transactions", () => {
  it("[FR-8.8] being repaid is income; repaying what I borrowed is an expense", () => {
    const made = { categoryId: "lend" as CategoryId, now: NOW };
    const paid = repayment(2, 100_000, "2026-11-10");
    expect(buildRepaymentTransaction(record, paid, made)).toMatchObject({
      type: "income",
      amount: 100_000,
      date: "2026-11-10",
      payee: "Rahul",
      note: null,
    });
    expect(buildRepaymentTransaction({ ...record, direction: "borrowed" }, paid, made).type).toBe(
      "expense",
    );
  });

  it("[FR-8.10] an edit moves the transaction's amount and date", () => {
    expect(repaymentTransactionChanges(repayment(1, 5, "2026-11-06"), NOW)).toEqual({
      amount: 5,
      date: "2026-11-06",
      updatedAt: NOW,
    });
  });
});
