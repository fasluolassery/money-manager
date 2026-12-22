import type { Collection } from "mongodb";
import { AGGREGATION_MAX_TIME_MS } from "../../db/client.js";
import { startsWithIgnoringCase } from "../../db/regex.js";
import type { TransactionDocument } from "./transactions.collection.js";

/** The most suggestions the payee field shows (FR-4.13). */
export const PAYEE_SUGGESTION_LIMIT = 10;

const NEWEST_FIRST = { date: -1, createdAt: -1 } as const;

/**
 * Distinct payees of this user's transactions outside the Trash that start with `prefix`,
 * ignoring case, most recently used first (FR-4.13). Payees that differ only in case count as
 * one, spelled as on their most recent transaction. `prefix` is escaped, so `.*` matches only
 * itself (DESIGN 9.7).
 */
export async function findPayees(
  transactions: Collection<TransactionDocument>,
  userId: string,
  prefix: string,
): Promise<string[]> {
  const rows = await transactions
    .aggregate<{ payee: string }>(
      [
        { $match: { userId, deletedAt: null, payee: startsWithIgnoringCase(prefix) } },
        { $sort: NEWEST_FIRST },
        {
          $group: {
            _id: { $toLower: "$payee" },
            payee: { $first: "$payee" },
            date: { $first: "$date" },
            createdAt: { $first: "$createdAt" },
          },
        },
        { $sort: NEWEST_FIRST },
        { $limit: PAYEE_SUGGESTION_LIMIT },
        { $project: { _id: 0, payee: 1 } },
      ],
      { maxTimeMS: AGGREGATION_MAX_TIME_MS },
    )
    .toArray();
  return rows.map((row) => row.payee);
}
