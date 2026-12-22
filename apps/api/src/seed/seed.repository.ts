import type { Db } from "mongodb";
import { BILL_CYCLES_COLLECTION, BILLS_COLLECTION } from "../modules/bills/bills.collection.js";
import { CATEGORIES_COLLECTION } from "../modules/categories/categories.collection.js";
import { GOALS_COLLECTION } from "../modules/goals/goals.collection.js";
import { LENDING_COLLECTION } from "../modules/lending/lending.collection.js";
import { TRANSACTIONS_COLLECTION } from "../modules/transactions/transactions.collection.js";

/** Better Auth's users collection (DESIGN 7.1). */
const AUTH_USERS_COLLECTION = "user";

export type SeedUser = { userId: string; name: string; email: string };

/**
 * The development user to seed: the one with `email`, or the only user when none is given.
 * Null when there's no such user, or several and no email to choose by.
 */
export async function findSeedUser(db: Db, email?: string): Promise<SeedUser | null> {
  // Better Auth may store the id as a string or an ObjectId; both print as the session's userId.
  const users = await db
    .collection<{ _id: unknown; name: string; email: string }>(AUTH_USERS_COLLECTION)
    .find(email === undefined ? {} : { email }, { limit: 2 })
    .toArray();
  const [user] = users;
  if (user === undefined || users.length > 1) return null;
  return { userId: String(user._id), name: user.name, email: user.email };
}

/**
 * Removes the user's transactions (Trash included), bills, lending records, goals and categories,
 * so the seed starts clean.
 */
export async function clearUserData(db: Db, userId: string): Promise<void> {
  await db.collection(GOALS_COLLECTION).deleteMany({ userId });
  await db.collection(LENDING_COLLECTION).deleteMany({ userId });
  await db.collection(BILL_CYCLES_COLLECTION).deleteMany({ userId });
  await db.collection(BILLS_COLLECTION).deleteMany({ userId });
  await db.collection(TRANSACTIONS_COLLECTION).deleteMany({ userId });
  await db.collection(CATEGORIES_COLLECTION).deleteMany({ userId });
}
