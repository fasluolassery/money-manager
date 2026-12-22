import {
  type CalendarDate,
  type CategoryId,
  type HomeResponse,
  monthBounds,
  monthOf,
  type ReportsComparisonQuery,
  type ReportsComparisonResponse,
  type ReportsSummaryQuery,
  type ReportsSummaryResponse,
  type ReportsTrendQuery,
  type ReportsTrendResponse,
  todayIn,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import { NotFoundError, ValidationError } from "../../errors.js";
import type { CategoriesRepository } from "../categories/categories.repository.js";
import type { TransactionsRepository } from "../transactions/transactions.repository.js";
import type { UsersRepository } from "../users/users.repository.js";
import {
  balanceFromTotals,
  compareSpending,
  comparisonRange,
  isMonthInRange,
  monthTotals,
  reportMonthRange,
  spendingByCategory,
  trendMonths,
  trendSpending,
} from "./reports.domain.js";

export type ReportsService = ReturnType<typeof createReportsService>;

export type ReportsServiceDeps = {
  transactionsRepository: TransactionsRepository;
  categoriesRepository: CategoriesRepository;
  usersRepository: UsersRepository;
  clock: Clock;
};

async function loadProfile({ usersRepository, clock }: ReportsServiceDeps, userId: string) {
  const profile = await usersRepository.findByUserId(userId);
  if (profile === null) throw new NotFoundError();
  return { ...profile, today: todayIn(profile.timezone, clock.now()) };
}

/** Adds each category's name and emoji to rows that carry only its id. */
async function labelled<T extends { categoryId: string }>(
  { categoriesRepository }: ReportsServiceDeps,
  userId: string,
  rows: T[],
) {
  const categories = await categoriesRepository.listByUser(userId);
  const byId = new Map<string, (typeof categories)[number]>(categories.map((c) => [c.id, c]));
  return rows.map((row) => {
    const category = byId.get(row.categoryId);
    return {
      ...row,
      categoryId: row.categoryId as CategoryId,
      name: category?.name ?? "",
      emoji: category?.emoji ?? "",
    };
  });
}

/** Home's figures; for now the overall balance (FR-9.13). */
async function getHome(deps: ReportsServiceDeps, userId: string): Promise<HomeResponse> {
  const profile = await loadProfile(deps, userId);
  const totals = await deps.transactionsRepository.balanceTotals(
    userId,
    profile.openingBalanceDate,
  );
  return { balance: balanceFromTotals(profile.openingBalance, totals) };
}

/** A month's spent, income, left over and categories; a month off the picker → 400 (FR-5.13). */
async function getSummary(
  deps: ReportsServiceDeps,
  userId: string,
  query: ReportsSummaryQuery,
): Promise<ReportsSummaryResponse> {
  const { transactionsRepository } = deps;
  const profile = await loadProfile(deps, userId);
  const earliest = await transactionsRepository.earliestTransactionDate(userId);
  const range = reportMonthRange(profile.openingBalanceDate, earliest, profile.today);
  if (!isMonthInRange(query.month, range)) {
    throw new ValidationError([{ field: "month", message: VALIDATION_MESSAGES.monthOutOfRange }]);
  }
  const { first, last } = monthBounds(query.month);
  const scope = { userId, from: first, to: last, includeLending: query.includeLending };
  const [totals, byCategory] = await Promise.all([
    transactionsRepository.totalsIn(scope),
    transactionsRepository.spentByCategory(scope),
  ]);
  const categories = await labelled(deps, userId, spendingByCategory(byCategory));
  return { month: query.month, ...range, ...monthTotals(totals), categories };
}

/** Spending for each of the last `months` months, ending this month (FR-5.15). */
async function getTrend(
  deps: ReportsServiceDeps,
  userId: string,
  query: ReportsTrendQuery,
): Promise<ReportsTrendResponse> {
  const profile = await loadProfile(deps, userId);
  const months = trendMonths(monthOf(profile.today), query.months);
  const rows = await deps.transactionsRepository.spentByMonth({
    userId,
    from: monthBounds(months[0] ?? monthOf(profile.today)).first,
    to: profile.today,
    includeLending: query.includeLending,
  });
  return { months: trendSpending(months, rows) };
}

/** Per-category spending against the month before, over the same days (FR-5.16, FR-9.23). */
async function getComparison(
  deps: ReportsServiceDeps,
  userId: string,
  query: ReportsComparisonQuery,
): Promise<ReportsComparisonResponse> {
  const profile = await loadProfile(deps, userId);
  const ranges = comparisonRange(query.month, profile.today);
  const spentIn = (range: { from: CalendarDate; to: CalendarDate }) =>
    deps.transactionsRepository.spentByCategory({
      userId,
      ...range,
      includeLending: query.includeLending,
    });
  const [current, previous] = await Promise.all([
    spentIn(ranges.current),
    spentIn(ranges.previous),
  ]);
  const categories = await labelled(deps, userId, compareSpending(current, previous));
  return { month: query.month, ...ranges, categories };
}

/**
 * Every money figure (DESIGN 14.1). The database adds up the totals, so no request loads every
 * transaction (DESIGN 13, Database); the domain applies the formulas (Spec Rule 9).
 */
export function createReportsService(deps: ReportsServiceDeps) {
  return {
    getHome: (userId: string) => getHome(deps, userId),
    getSummary: (userId: string, query: ReportsSummaryQuery) => getSummary(deps, userId, query),
    getTrend: (userId: string, query: ReportsTrendQuery) => getTrend(deps, userId, query),
    getComparison: (userId: string, query: ReportsComparisonQuery) =>
      getComparison(deps, userId, query),
  };
}
