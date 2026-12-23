import { type AwilixContainer, asFunction } from "awilix";
import { createAccountRepository } from "./account.repository.js";
import { createAccountService } from "./account.service.js";
import { createBackupRepository } from "./backup.repository.js";
import { createBackupService } from "./backup.service.js";
import { createUsersRepository } from "./users.repository.js";
import { createUsersService } from "./users.service.js";

/** One call from `container.ts` registers this feature (DESIGN 4.4). */
export function registerUsersModule(container: AwilixContainer): void {
  container.register({
    usersRepository: asFunction(createUsersRepository).singleton(),
    usersService: asFunction(createUsersService).singleton(),
    backupRepository: asFunction(createBackupRepository).singleton(),
    backupService: asFunction(createBackupService).singleton(),
    accountRepository: asFunction(createAccountRepository).singleton(),
    accountService: asFunction(createAccountService).singleton(),
  });
}
