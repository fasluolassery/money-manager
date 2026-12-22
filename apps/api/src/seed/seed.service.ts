import { type CalendarDate, type CategoryId, todayIn } from "@money-manager/shared";
import type { AppCradle } from "../container.js";
import {
  sampleBills,
  sampleGoals,
  sampleLending,
  sampleTransactions,
  seedOpeningBalance,
} from "./seed.domain.js";
import { clearUserData, type SeedUser } from "./seed.repository.js";

type SeedDeps = Pick<
  AppCradle,
  | "db"
  | "clock"
  | "categoriesRepository"
  | "transactionsService"
  | "usersService"
  | "billsService"
  | "lendingService"
  | "goalsService"
>;

/**
 * Resets the user's data and loads the default categories, an opening balance, a few bills,
 * lending records and goals, and
 * about three months of transactions through the same services the API uses, so every record is valid
 * (DESIGN 11.8). Running it again gives the same data, with no duplicates. Returns how many
 * transactions it created.
 */
export async function seedDevData(deps: SeedDeps, user: SeedUser): Promise<number> {
  const { db, clock, categoriesRepository, transactionsService, usersService } = deps;
  await usersService.ensureProfile(user.userId);
  const me = await usersService.getMe(user.userId, user);
  const today: CalendarDate = todayIn(me.timezone, clock.now());

  await clearUserData(db, user.userId);
  await categoriesRepository.insertDefaultCategories(user.userId, clock.now());
  const opening = seedOpeningBalance(today);
  await usersService.patchMe(user.userId, user, {
    version: me.version,
    timezone: me.timezone,
    openingBalance: opening.amount,
    openingBalanceDate: opening.date,
  });

  const categories = await categoriesRepository.listByUser(user.userId);
  const idOf = new Map(categories.map((category) => [category.name, category.id]));
  const samples = sampleTransactions(today);
  for (const { category, ...body } of samples) {
    const categoryId = idOf.get(category) as CategoryId;
    await transactionsService.createTransaction(user.userId, { ...body, categoryId });
  }
  for (const { category, ...bill } of sampleBills(today)) {
    const categoryId = idOf.get(category) as CategoryId;
    await deps.billsService.createBill(user.userId, { ...bill, categoryId });
  }
  const lending = sampleLending(today);
  for (const record of lending) {
    await deps.lendingService.createRecord(user.userId, record);
  }
  await seedGoals(deps, user.userId, today);
  return samples.length + lending.length;
}

/** Creates the sample goals and adds their contributions one by one, as the app would. */
async function seedGoals(deps: SeedDeps, userId: string, today: CalendarDate): Promise<void> {
  for (const { goal, contributions } of sampleGoals(today)) {
    let saved = (await deps.goalsService.createGoal(userId, goal)).goal;
    for (const contribution of contributions) {
      const body = { ...contribution, version: saved.version };
      saved = (await deps.goalsService.addContribution(userId, saved.id, body)).goal;
    }
  }
}
