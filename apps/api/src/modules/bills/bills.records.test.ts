import type { CalendarDate, CategoryId, Id, Paise } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { RuleViolationError } from "../../errors.js";
import {
  assertNotPaused,
  assertPaused,
  type Bill,
  buildBillChanges,
  buildBillPayment,
  buildCycle,
  buildNewBill,
  closeCycle,
  reopenCycle,
  toBillCycleResponse,
  toBillResponse,
} from "./bills.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const BILLS = "6730f1a2b3c4d5e6f7a8b901" as CategoryId;
const date = (value: string) => value as CalendarDate;

const bill: Bill = {
  id: "6730f1a2b3c4d5e6f7a8b9aa" as Id,
  userId: "user_1",
  name: "Electricity",
  amount: 180_000 as Paise,
  categoryId: BILLS,
  frequency: "monthly",
  dueDay: 31,
  nextDueDate: date("2026-11-30"),
  paused: false,
  note: null,
  version: 3,
};

describe("buildNewBill", () => {
  it("[FR-7.1] [FR-7.3] remembers the first due date's day and starts unpaused", () => {
    const created = buildNewBill(
      "user_1",
      {
        name: "Rent",
        amount: 1_500_000 as Paise,
        frequency: "monthly",
        nextDueDate: date("2026-12-31"),
        categoryId: BILLS,
      },
      NOW,
    );
    expect(created).toMatchObject({
      dueDay: 31,
      nextDueDate: "2026-12-31",
      paused: false,
      note: null,
      idempotencyKey: null,
      currency: "INR",
      version: 1,
    });
  });

  it("[FR-7.1] keeps a note and a retry key when given", () => {
    const retryUuid = crypto.randomUUID();
    const created = buildNewBill(
      "user_1",
      {
        name: "Rent",
        amount: 1 as Paise,
        frequency: "quarterly",
        nextDueDate: date("2026-12-05"),
        categoryId: BILLS,
        note: "Flat 4B",
        idempotencyKey: retryUuid,
      },
      NOW,
    );
    expect(created).toMatchObject({ note: "Flat 4B", frequency: "quarterly", dueDay: 5 });
    expect(created.idempotencyKey).toBe(retryUuid);
  });
});

describe("buildBillChanges", () => {
  it("[FR-7.6] a new due date also sets the day; untouched fields stay out", () => {
    expect(buildBillChanges({ version: 3, nextDueDate: date("2027-01-12") }, NOW)).toEqual({
      nextDueDate: "2027-01-12",
      dueDay: 12,
      updatedAt: NOW,
    });
  });

  it("[FR-7.1] passes every other field through", () => {
    const changes = buildBillChanges(
      {
        version: 3,
        name: "Power",
        amount: 2 as Paise,
        categoryId: BILLS,
        frequency: "quarterly",
        note: null,
      },
      NOW,
    );
    expect(changes).toEqual({
      name: "Power",
      amount: 2,
      categoryId: BILLS,
      frequency: "quarterly",
      note: null,
      updatedAt: NOW,
    });
  });
});

describe("bill responses", () => {
  it("[FR-7.8] adds today's status and leaves out the user", () => {
    const response = toBillResponse(bill, date("2026-11-28"));
    expect(response).toMatchObject({ status: "upcoming", currency: "INR", version: 3 });
    expect(response).not.toHaveProperty("userId");
  });

  it("[FR-7.18] returns a cycle as it is", () => {
    const cycle = {
      id: bill.id,
      dueDate: date("2026-10-31"),
      status: "skipped" as const,
      amount: null,
      transactionId: null,
    };
    expect(toBillCycleResponse(cycle)).toEqual(cycle);
  });
});

describe("bill actions", () => {
  it("[FR-7.16] paying, skipping or pausing needs a running bill; resuming a paused one", () => {
    expect(() => assertNotPaused({ paused: true })).toThrow(RuleViolationError);
    expect(() => assertNotPaused({ paused: false })).not.toThrow();
    expect(() => assertPaused({ paused: false })).toThrow(RuleViolationError);
    expect(() => assertPaused({ paused: true })).not.toThrow();
  });

  it("[FR-7.14] [FR-7.15] closing a cycle moves on from the due date; [FR-7.19] undo goes back", () => {
    expect(closeCycle(bill, NOW)).toEqual({ nextDueDate: "2026-12-31", updatedAt: NOW });
    expect(reopenCycle({ dueDate: date("2026-10-31") }, NOW)).toEqual({
      nextDueDate: "2026-10-31",
      updatedAt: NOW,
    });
  });

  it("[FR-7.13] [FR-7.18] a payment records the cycle and an expense named after the bill", () => {
    const id = "6730f1a2b3c4d5e6f7a8b9bb" as Id;
    const transactionId = "6730f1a2b3c4d5e6f7a8b9cc" as Id;
    const paid = buildCycle(bill, {
      id,
      payment: { amount: 175_000 as Paise, transactionId },
      now: NOW,
    });
    expect(paid).toMatchObject({
      billId: bill.id,
      dueDate: "2026-11-30",
      status: "paid",
      amount: 175_000,
    });
    expect(buildCycle(bill, { id, payment: null, now: NOW })).toMatchObject({
      status: "skipped",
      amount: null,
      transactionId: null,
    });
    const expense = buildBillPayment(bill, {
      amount: 175_000 as Paise,
      today: date("2026-11-24"),
      now: NOW,
    });
    expect(expense).toMatchObject({
      type: "expense",
      categoryId: BILLS,
      date: "2026-11-24",
      note: "Electricity",
      payee: null,
      source: { kind: "bill" },
      version: 1,
    });
  });
});
