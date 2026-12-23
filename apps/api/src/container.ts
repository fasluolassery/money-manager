import { type AwilixContainer, asFunction, asValue, createContainer, InjectionMode } from "awilix";
import type pino from "pino";
import { type Auth, createAuth } from "./auth/auth.js";
import { type AuthAdapter, createAuthAdapter } from "./auth/auth-adapter.js";
import { type Clock, systemClock } from "./clock.js";
import type { Config } from "./config.js";
import type { Db, DbHandle, MongoClient } from "./db/client.js";
import { registerBillsModule } from "./modules/bills/bills.register.js";
import type { BillsRepository } from "./modules/bills/bills.repository.js";
import type { BillsService } from "./modules/bills/bills.service.js";
import { registerCategoriesModule } from "./modules/categories/categories.register.js";
import type { CategoriesRepository } from "./modules/categories/categories.repository.js";
import type { CategoriesService } from "./modules/categories/categories.service.js";
import { registerGoalsModule } from "./modules/goals/goals.register.js";
import type { GoalsRepository } from "./modules/goals/goals.repository.js";
import type { GoalsService } from "./modules/goals/goals.service.js";
import { registerLendingModule } from "./modules/lending/lending.register.js";
import type { LendingRepository } from "./modules/lending/lending.repository.js";
import type { LendingService } from "./modules/lending/lending.service.js";
import { registerReportsModule } from "./modules/reports/reports.register.js";
import type { ReportsService } from "./modules/reports/reports.service.js";
import { registerTransactionsModule } from "./modules/transactions/transactions.register.js";
import type { TransactionsRepository } from "./modules/transactions/transactions.repository.js";
import type {
  TransactionsService,
  TransactionsTrashService,
} from "./modules/transactions/transactions.service.js";
import type { AccountRepository } from "./modules/users/account.repository.js";
import type { AccountService } from "./modules/users/account.service.js";
import type { BackupRepository } from "./modules/users/backup.repository.js";
import type { BackupService } from "./modules/users/backup.service.js";
import { registerUsersModule } from "./modules/users/users.register.js";
import type { UsersRepository } from "./modules/users/users.repository.js";
import type { UsersService } from "./modules/users/users.service.js";

export type AppCradle = {
  config: Config;
  logger: pino.Logger;
  db: Db;
  mongoClient: MongoClient;
  clock: Clock;
  auth: Auth;
  authAdapter: AuthAdapter;
  billsRepository: BillsRepository;
  billsService: BillsService;
  goalsRepository: GoalsRepository;
  goalsService: GoalsService;
  lendingRepository: LendingRepository;
  lendingService: LendingService;
  categoriesRepository: CategoriesRepository;
  categoriesService: CategoriesService;
  reportsService: ReportsService;
  transactionsRepository: TransactionsRepository;
  transactionsService: TransactionsService;
  transactionsTrashService: TransactionsTrashService;
  usersRepository: UsersRepository;
  usersService: UsersService;
  backupRepository: BackupRepository;
  backupService: BackupService;
  accountRepository: AccountRepository;
  accountService: AccountService;
};

export type CreateContainerInput = {
  config: Config;
  logger: pino.Logger;
  dbHandle: DbHandle;
};

/**
 * Wires config, logger, db and every feature module (DESIGN 4.4, D-35).
 * New modules: add the folder, then one `registerXModule(container)` line below.
 */
export function createAppContainer(input: CreateContainerInput): AwilixContainer<AppCradle> {
  const container = createContainer<AppCradle>({
    injectionMode: InjectionMode.PROXY,
  });

  container.register({
    config: asValue(input.config),
    logger: asValue(input.logger),
    db: asValue(input.dbHandle.db),
    mongoClient: asValue(input.dbHandle.client),
    clock: asValue(systemClock),
    auth: asFunction(createAuth).singleton(),
    authAdapter: asFunction(createAuthAdapter).singleton(),
  });

  // One registration call per feature module.
  registerBillsModule(container);
  registerLendingModule(container);
  registerGoalsModule(container);
  registerCategoriesModule(container);
  registerReportsModule(container);
  registerTransactionsModule(container);
  registerUsersModule(container);

  return container;
}
