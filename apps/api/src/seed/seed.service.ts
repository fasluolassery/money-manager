import { type CalendarDate, type CategoryId, todayIn } from "@money-manager/shared";
import type { AppCradle } from "../container.js";
import {
  sampleBills,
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
>;

/**
 * Resets the user's data and loads the default categories, an opening balance, a few bills and
 * lending records, and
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
  return samples.length + lending.length;
}
