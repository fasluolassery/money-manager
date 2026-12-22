import type { HomeResponse } from "@money-manager/shared";
import { NotFoundError } from "../../errors.js";
import type { TransactionsRepository } from "../transactions/transactions.repository.js";
import type { UsersRepository } from "../users/users.repository.js";
import { balanceFromTotals } from "./reports.domain.js";

export type ReportsService = ReturnType<typeof createReportsService>;

export type ReportsServiceDeps = {
  transactionsRepository: TransactionsRepository;
  usersRepository: UsersRepository;
};

/**
 * Every money figure (DESIGN 14.1). The database adds up the totals, so no request loads every
 * transaction (DESIGN 13, Database); the domain applies the formula.
 */
export function createReportsService({
  transactionsRepository,
  usersRepository,
}: ReportsServiceDeps) {
  return {
    /** Home's figures; for now the overall balance (FR-9.13). */
    async getHome(userId: string): Promise<HomeResponse> {
      const profile = await usersRepository.findByUserId(userId);
      if (profile === null) throw new NotFoundError();
      const totals = await transactionsRepository.balanceTotals(userId, profile.openingBalanceDate);
      return { balance: balanceFromTotals(profile.openingBalance, totals) };
    },
  };
}
