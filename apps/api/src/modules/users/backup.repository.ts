import type { Db, ObjectId, WithId } from "mongodb";
import type { DbSession } from "../../db/transaction.js";
import {
  BILL_CYCLES_COLLECTION,
  BILLS_COLLECTION,
  type BillCycleDocument,
  type BillDocument,
} from "../bills/bills.collection.js";
import {
  CATEGORIES_COLLECTION,
  type CategoryDocument,
} from "../categories/categories.collection.js";
import { GOALS_COLLECTION, type GoalDocument } from "../goals/goals.collection.js";
import { LENDING_COLLECTION, type LendingRecordDocument } from "../lending/lending.collection.js";
import {
  TRANSACTIONS_COLLECTION,
  type TransactionDocument,
} from "../transactions/transactions.collection.js";
import { PROFILES_COLLECTION, type ProfileDocument } from "./users.collection.js";

export type BackupRepository = ReturnType<typeof createBackupRepository>;

const iso = (date: Date): string => date.toISOString();
const isoOrNull = (date: Date | null): string | null => (date === null ? null : iso(date));
const hexOrUndefined = (id: ObjectId | undefined): string | undefined => id?.toHexString();

/** `createdAt`, `updatedAt` and `version`, as the export schema has them. */
function meta(document: { createdAt: Date; updatedAt: Date; version: number }) {
  return {
    createdAt: iso(document.createdAt),
    updatedAt: iso(document.updatedAt),
    version: document.version,
  };
}

function toProfile(document: ProfileDocument) {
  return {
    timezone: document.timezone,
    openingBalance: document.openingBalance,
    openingBalanceDate: document.openingBalanceDate,
    currency: document.currency,
    lastBackupAt: isoOrNull(document.lastBackupAt),
    onboardedAt: isoOrNull(document.onboardedAt),
    ...meta(document),
  };
}

function toCategory(document: WithId<CategoryDocument>) {
  const { _id, name, icon, colour, type, builtIn } = document;
  return { id: _id.toHexString(), name, icon, colour, type, builtIn, ...meta(document) };
}

function toTransaction(document: WithId<TransactionDocument>) {
  const { source } = document;
  return {
    id: document._id.toHexString(),
    type: document.type,
    amount: document.amount,
    currency: document.currency,
    categoryId: document.categoryId.toHexString(),
    date: document.date,
    payee: document.payee,
    note: document.note,
    source: {
      kind: source.kind,
      billCycleId: hexOrUndefined(source.billCycleId),
      recordId: hexOrUndefined(source.recordId),
      repaymentId: hexOrUndefined(source.repaymentId),
    },
    deletedAt: isoOrNull(document.deletedAt),
    ...meta(document),
  };
}

function toGoal(document: WithId<GoalDocument>) {
  return {
    id: document._id.toHexString(),
    name: document.name,
    targetAmount: document.targetAmount,
    currency: document.currency,
    deadline: document.deadline,
    icon: document.icon,
    colour: document.colour,
    contributions: document.contributions.map(({ _id, amount, date }) => ({
      id: _id.toHexString(),
      amount,
      date,
    })),
    completedAt: isoOrNull(document.completedAt),
    ...meta(document),
  };
}

function toBill(document: WithId<BillDocument>) {
  const { _id, categoryId, name, amount, currency, frequency, dueDay, nextDueDate } = document;
  return {
    id: _id.toHexString(),
    name,
    amount,
    currency,
    categoryId: categoryId.toHexString(),
    frequency,
    dueDay,
    nextDueDate,
    paused: document.paused,
    note: document.note,
    ...meta(document),
  };
}

function toBillCycle(document: WithId<BillCycleDocument>) {
  return {
    id: document._id.toHexString(),
    billId: document.billId.toHexString(),
    dueDate: document.dueDate,
    status: document.status,
    amount: document.amount,
    transactionId: document.transactionId?.toHexString() ?? null,
    createdAt: iso(document.createdAt),
  };
}

function toLendingRecord(document: WithId<LendingRecordDocument>) {
  return {
    id: document._id.toHexString(),
    person: document.person,
    direction: document.direction,
    amount: document.amount,
    currency: document.currency,
    date: document.date,
    dueDate: document.dueDate,
    note: document.note,
    transactionId: document.transactionId.toHexString(),
    repayments: document.repayments.map(({ _id, amount, date, transactionId }) => ({
      id: _id.toHexString(),
      amount,
      date,
      transactionId: transactionId.toHexString(),
    })),
    settledAt: isoOrNull(document.settledAt),
    ...meta(document),
  };
}

/**
 * Reads everything one user has, for the backup file (FR-10.3, DESIGN 6.6). Every query filters
 * by `userId` (DESIGN 4.5); documents are mapped field by field, so nothing internal is copied.
 * Dates stay plain strings here; the export schema checks and brands them on the way out.
 */
export function createBackupRepository({ db }: { db: Db }) {
  function all<T extends { userId: string }>(name: string, userId: string, session: DbSession) {
    return db
      .collection<T>(name)
      .find({ userId } as never, { session, sort: { _id: 1 } })
      .toArray() as Promise<WithId<T>[]>;
  }

  return {
    async readProfile(userId: string, session: DbSession) {
      const document = await db
        .collection<ProfileDocument>(PROFILES_COLLECTION)
        .findOne({ userId }, { session });
      return document === null ? null : toProfile(document);
    },

    async readData(userId: string, session: DbSession) {
      // One after another: a transaction's session doesn't take parallel operations.
      const read = <T extends { userId: string }>(name: string) => all<T>(name, userId, session);
      return {
        categories: (await read<CategoryDocument>(CATEGORIES_COLLECTION)).map(toCategory),
        transactions: (await read<TransactionDocument>(TRANSACTIONS_COLLECTION)).map(toTransaction),
        goals: (await read<GoalDocument>(GOALS_COLLECTION)).map(toGoal),
        bills: (await read<BillDocument>(BILLS_COLLECTION)).map(toBill),
        billCycles: (await read<BillCycleDocument>(BILL_CYCLES_COLLECTION)).map(toBillCycle),
        lendingRecords: (await read<LendingRecordDocument>(LENDING_COLLECTION)).map(
          toLendingRecord,
        ),
      };
    },

    /** Records the download; no version check or bump, as it can't conflict with an edit (DESIGN 6.1). */
    async setLastBackupAt(userId: string, at: Date, session: DbSession): Promise<void> {
      await db
        .collection<ProfileDocument>(PROFILES_COLLECTION)
        .updateOne({ userId }, { $set: { lastBackupAt: at } }, { session });
    },
  };
}
