import { ObjectId } from "mongodb";
import type { BillCycleDocument, BillDocument } from "../modules/bills/bills.collection.js";
import type { CategoryDocument } from "../modules/categories/categories.collection.js";
import type { GoalDocument } from "../modules/goals/goals.collection.js";
import type {
  LendingRecordDocument,
  RepaymentDocument,
} from "../modules/lending/lending.collection.js";
import type { TransactionDocument } from "../modules/transactions/transactions.collection.js";
import type { ProfileDocument } from "../modules/users/users.collection.js";

// Shared test-data primitives and builders (DESIGN 10.8). Tests set only the fields they care about.

export function buildObjectId(overrides?: { hex?: string }): ObjectId {
  if (overrides?.hex !== undefined) return new ObjectId(overrides.hex);
  return new ObjectId();
}

export function buildUserId(overrides?: { value?: string }): string {
  return overrides?.value ?? `user_${buildObjectId().toHexString()}`;
}

const BUILT_AT = new Date("2026-11-24T10:00:00.000Z");

/** A valid `profiles` document. */
export function buildProfileDocument(overrides: Partial<ProfileDocument> = {}): ProfileDocument {
  return {
    userId: buildUserId(),
    timezone: "Asia/Kolkata",
    openingBalance: 0,
    openingBalanceDate: "2026-11-24",
    currency: "INR",
    lastBackupAt: null,
    onboardedAt: null,
    createdAt: BUILT_AT,
    updatedAt: BUILT_AT,
    version: 1,
    ...overrides,
  };
}

/** A valid `categories` document. */
export function buildCategoryDocument(overrides: Partial<CategoryDocument> = {}): CategoryDocument {
  const name = overrides.name ?? "Groceries";
  return {
    userId: buildUserId(),
    name,
    nameLower: name.toLowerCase(),
    icon: "basket",
    colour: "green",
    type: "expense",
    builtIn: false,
    createdAt: BUILT_AT,
    updatedAt: BUILT_AT,
    version: 1,
    ...overrides,
  };
}

/** A valid `transactions` document: a manual ₹125.50 expense, not trashed. */
export function buildTransactionDocument(
  overrides: Partial<TransactionDocument> = {},
): TransactionDocument {
  return {
    userId: buildUserId(),
    type: "expense",
    amount: 12550,
    currency: "INR",
    categoryId: buildObjectId(),
    date: "2026-11-24",
    payee: null,
    note: null,
    source: { kind: "manual" },
    deletedAt: null,
    idempotencyKey: null,
    createdAt: BUILT_AT,
    updatedAt: BUILT_AT,
    version: 1,
    ...overrides,
  };
}

/** A valid bill document; override fields per test (DESIGN 5.3). */
export function buildBillDocument(overrides: Partial<BillDocument> = {}): BillDocument {
  return {
    userId: buildUserId(),
    name: "Electricity",
    amount: 180_000,
    currency: "INR",
    categoryId: buildObjectId(),
    frequency: "monthly",
    dueDay: 12,
    nextDueDate: "2026-12-12",
    paused: false,
    note: null,
    idempotencyKey: null,
    createdAt: BUILT_AT,
    updatedAt: BUILT_AT,
    version: 1,
    ...overrides,
  };
}

/** A valid closed cycle of a bill (DESIGN 5.3). */
export function buildBillCycleDocument(
  overrides: Partial<BillCycleDocument> = {},
): BillCycleDocument {
  return {
    userId: buildUserId(),
    billId: buildObjectId(),
    dueDate: "2026-11-12",
    status: "skipped",
    amount: null,
    transactionId: null,
    createdAt: BUILT_AT,
    ...overrides,
  };
}

/** A valid lending record: Rahul borrowed ₹5,000 from me on 1 Nov 2026 (DESIGN 5.3). */
export function buildLendingRecordDocument(
  overrides: Partial<LendingRecordDocument> = {},
): LendingRecordDocument {
  return {
    userId: buildUserId(),
    person: "Rahul",
    direction: "lent",
    amount: 500_000,
    currency: "INR",
    date: "2026-11-01",
    dueDate: null,
    note: null,
    transactionId: buildObjectId(),
    repayments: [],
    settledAt: null,
    idempotencyKey: null,
    createdAt: BUILT_AT,
    updatedAt: BUILT_AT,
    version: 1,
    ...overrides,
  };
}

/** A valid repayment to embed in a lending record (DESIGN 5.3). */
export function buildRepaymentDocument(
  overrides: Partial<RepaymentDocument> = {},
): RepaymentDocument {
  return {
    _id: buildObjectId(),
    amount: 100_000,
    date: "2026-11-10",
    transactionId: buildObjectId(),
    idempotencyKey: null,
    ...overrides,
  };
}

/** A valid goal: ₹20,000 for a Goa trip, nothing saved yet (DESIGN 5.3). */
export function buildGoalDocument(overrides: Partial<GoalDocument> = {}): GoalDocument {
  return {
    userId: buildUserId(),
    name: "Goa trip",
    targetAmount: 2_000_000,
    currency: "INR",
    deadline: null,
    icon: "beach",
    colour: "blue",
    contributions: [],
    completedAt: null,
    idempotencyKey: null,
    createdAt: BUILT_AT,
    updatedAt: BUILT_AT,
    version: 1,
    ...overrides,
  };
}
