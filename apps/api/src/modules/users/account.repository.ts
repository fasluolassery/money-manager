import type { Db } from "mongodb";
import type { DbSession } from "../../db/transaction.js";
import { BILL_CYCLES_COLLECTION, BILLS_COLLECTION } from "../bills/bills.collection.js";
import { CATEGORIES_COLLECTION } from "../categories/categories.collection.js";
import { GOALS_COLLECTION } from "../goals/goals.collection.js";
import { LENDING_COLLECTION } from "../lending/lending.collection.js";
import { TRANSACTIONS_COLLECTION } from "../transactions/transactions.collection.js";
import { PROFILES_COLLECTION } from "./users.collection.js";

/**
 * Every app collection, each holding documents with a `userId` (D-02). A test checks this list
 * against the registered collections, so a new collection can't be left out of deletion.
 */
export const APP_COLLECTIONS = [
  GOALS_COLLECTION,
  LENDING_COLLECTION,
  BILL_CYCLES_COLLECTION,
  BILLS_COLLECTION,
  TRANSACTIONS_COLLECTION,
  CATEGORIES_COLLECTION,
  PROFILES_COLLECTION,
] as const;

export type AccountRepository = ReturnType<typeof createAccountRepository>;

/** Removes a user's app data (DESIGN 5.5); Better Auth's own data goes through Better Auth. */
export function createAccountRepository({ db }: { db: Db }) {
  return {
    /** Deletes every document with this `userId` from every app collection. Safe to repeat. */
    async deleteUserData(userId: string, session: DbSession): Promise<void> {
      // One after another: a transaction's session doesn't take parallel operations.
      for (const name of APP_COLLECTIONS) {
        await db.collection(name).deleteMany({ userId }, { session });
      }
    },
  };
}
