import { type CategoryId, type Id, RULE_MESSAGES, todayIn } from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import type { MongoClient } from "../../db/client.js";
import type { DbSession } from "../../db/transaction.js";
import { NotFoundError, RuleViolationError } from "../../errors.js";
import type { CategoriesRepository } from "../categories/categories.repository.js";
import type { TransactionsRepository } from "../transactions/transactions.repository.js";
import type { UsersRepository } from "../users/users.repository.js";
import type { LendingRepository } from "./lending.repository.js";

export type LendingServiceDeps = {
  lendingRepository: LendingRepository;
  categoriesRepository: CategoriesRepository;
  transactionsRepository: TransactionsRepository;
  usersRepository: UsersRepository;
  mongoClient: MongoClient;
  clock: Clock;
};

/** "Today" in the user's timezone, for dates and the overdue status (FR-8.7, FR-9.3). */
export async function todayFor({ usersRepository, clock }: LendingServiceDeps, userId: string) {
  const profile = await usersRepository.findByUserId(userId);
  if (profile === null) throw new NotFoundError();
  return todayIn(profile.timezone, clock.now());
}

/** The user's record, or `404` (DESIGN 4.5). */
export async function loadRecord(
  deps: LendingServiceDeps,
  userId: string,
  id: Id,
  session?: DbSession,
) {
  const record = await deps.lendingRepository.findById(userId, id, session);
  if (record === null) throw new NotFoundError();
  return record;
}

/** The built-in Lending category every record's transactions go in (FR-8.8, FR-8.9). */
export async function lendingCategory(
  deps: LendingServiceDeps,
  userId: string,
): Promise<CategoryId> {
  const categories = await deps.categoriesRepository.listByUser(userId);
  const lending = categories.find((category) => category.builtIn);
  if (lending === undefined) throw new RuleViolationError(RULE_MESSAGES.categoryNotFound);
  return lending.id;
}
