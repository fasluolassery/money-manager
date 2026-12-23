import type { AuthAdapter } from "../../auth/auth-adapter.js";
import type { MongoClient } from "../../db/client.js";
import { withTransaction } from "../../db/transaction.js";
import type { AccountRepository } from "./account.repository.js";

export type AccountService = ReturnType<typeof createAccountService>;

export type AccountServiceDeps = {
  accountRepository: AccountRepository;
  authAdapter: Pick<AuthAdapter, "deleteUser">;
  mongoClient: MongoClient;
};

/** Account deletion (FR-10.12, DESIGN 5.5). */
export function createAccountService({
  accountRepository,
  authAdapter,
  mongoClient,
}: AccountServiceDeps) {
  return {
    /**
     * Deletes all the user's app data in one transaction, then their Better Auth user, sessions
     * and linked Google account. Both steps are safe to repeat, so a failure in the second can
     * simply be retried (DESIGN 5.5).
     */
    async deleteAccount(userId: string): Promise<void> {
      await withTransaction(mongoClient, (session) =>
        accountRepository.deleteUserData(userId, session),
      );
      await authAdapter.deleteUser(userId);
    },
  };
}
