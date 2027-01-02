import type { CalendarDate, CategoryId, Month, Paise } from "@money-manager/shared";
import type { Collection, Document, ObjectId } from "mongodb";
import { AGGREGATION_MAX_TIME_MS } from "../../db/client.js";
import type { TransactionDocument } from "./transactions.collection.js";

type Transactions = Collection<TransactionDocument>;

/** Which transactions a report counts: one user's, outside the Trash, in a date range. */
export type FigureScope = {
  userId: string;
  from: CalendarDate;
  to: CalendarDate;
  /** False leaves out Lending transactions (FR-9.22). */
  includeLending: boolean;
};

/** The `$match` for a scope: never trashed (FR-9.20), optionally without Lending (FR-9.22). */
function matchScope({ userId, from, to, includeLending }: FigureScope): Document {
  return {
    userId,
    deletedAt: null,
    date: { $gte: from, $lte: to },
    ...(includeLending ? {} : { "source.kind": { $ne: "lending" } }),
  };
}

async function aggregate<T extends Document>(transactions: Transactions, pipeline: Document[]) {
  return transactions.aggregate<T>(pipeline, { maxTimeMS: AGGREGATION_MAX_TIME_MS }).toArray();
}

/** Income and expense totals in the scope (Spec Rule 9, Counting money). */
export async function totalsIn(transactions: Transactions, scope: FigureScope) {
  const groups = await aggregate<{ _id: "income" | "expense"; total: number }>(transactions, [
    { $match: matchScope(scope) },
    { $group: { _id: "$type", total: { $sum: "$amount" } } },
  ]);
  const totalOf = (type: "income" | "expense") =>
    (groups.find((group) => group._id === type)?.total ?? 0) as Paise;
  return { income: totalOf("income"), expense: totalOf("expense") };
}

/** Spending per category in the scope (FR-5.11, FR-5.16). */
export async function spentByCategory(transactions: Transactions, scope: FigureScope) {
  const groups = await aggregate<{ _id: ObjectId; spent: number }>(transactions, [
    { $match: { ...matchScope(scope), type: "expense" } },
    { $group: { _id: "$categoryId", spent: { $sum: "$amount" } } },
  ]);
  return groups.map((group) => ({
    categoryId: group._id.toHexString() as CategoryId,
    spent: group.spent as Paise,
  }));
}

/** Spending per calendar date in the scope (FR-12.3); dates with none are missing. */
export async function spentByDay(transactions: Transactions, scope: FigureScope) {
  const groups = await aggregate<{ _id: string; spent: number }>(transactions, [
    { $match: { ...matchScope(scope), type: "expense" } },
    { $group: { _id: "$date", spent: { $sum: "$amount" } } },
  ]);
  return groups.map((group) => ({ date: group._id as CalendarDate, spent: group.spent as Paise }));
}

/** Spending per calendar month in the scope (FR-5.15); months with none are missing. */
export async function spentByMonth(transactions: Transactions, scope: FigureScope) {
  const groups = await aggregate<{ _id: string; spent: number }>(transactions, [
    { $match: { ...matchScope(scope), type: "expense" } },
    { $group: { _id: { $substrBytes: ["$date", 0, 7] }, spent: { $sum: "$amount" } } },
  ]);
  return groups.map((group) => ({ month: group._id as Month, spent: group.spent as Paise }));
}

/** The date of the user's earliest transaction outside the Trash, or null (FR-5.13). */
export async function earliestTransactionDate(
  transactions: Transactions,
  userId: string,
): Promise<CalendarDate | null> {
  const first = await transactions.findOne(
    { userId, deletedAt: null },
    { sort: { date: 1 }, projection: { date: 1 } },
  );
  return first === null ? null : (first.date as CalendarDate);
}
