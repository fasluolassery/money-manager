import { type Id, todayIn } from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import type { MongoClient } from "../../db/client.js";
import type { DbSession } from "../../db/transaction.js";
import { NotFoundError } from "../../errors.js";
import type { CategoriesRepository } from "../categories/categories.repository.js";
import type { TransactionsRepository } from "../transactions/transactions.repository.js";
import type { UsersRepository } from "../users/users.repository.js";
import type { BillsRepository } from "./bills.repository.js";

/** What the bills service and its actions use. */
export type BillsServiceDeps = {
  billsRepository: BillsRepository;
  categoriesRepository: CategoriesRepository;
  transactionsRepository: TransactionsRepository;
  usersRepository: UsersRepository;
  mongoClient: MongoClient;
  clock: Clock;
};

/** "Today" in the user's timezone, which statuses and payment dates use (FR-7.10, FR-7.13). */
export async function todayFor({ usersRepository, clock }: BillsServiceDeps, userId: string) {
  const profile = await usersRepository.findByUserId(userId);
  if (profile === null) throw new NotFoundError();
  return todayIn(profile.timezone, clock.now());
}

/** The user's bill, or `404` (DESIGN 4.5). */
export async function loadBill(
  { billsRepository }: BillsServiceDeps,
  userId: string,
  id: Id,
  session?: DbSession,
) {
  const bill = await billsRepository.findById(userId, id, session);
  if (bill === null) throw new NotFoundError();
  return bill;
}
