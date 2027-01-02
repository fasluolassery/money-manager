import {
  type CalendarDate,
  type CategoryId,
  HOME_LIMITS,
  type HomePeriod,
  type HomeResponse,
  monthBounds,
  monthOf,
  PLAIN_LOOK,
  type ReportsComparisonQuery,
  type ReportsComparisonResponse,
  type ReportsSummaryQuery,
  type ReportsSummaryResponse,
  type ReportsTrendQuery,
  type ReportsTrendResponse,
  sumPaise,
  todayIn,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import { NotFoundError, ValidationError } from "../../errors.js";
import { dueThrough, toBillResponse } from "../bills/bills.domain.js";
import type { BillsRepository } from "../bills/bills.repository.js";
import type { CategoriesRepository } from "../categories/categories.repository.js";
import { toLendingResponse } from "../lending/lending.domain.js";
import type { LendingRepository } from "../lending/lending.repository.js";
import { toTransactionResponse } from "../transactions/transactions.domain.js";
import type { TransactionsRepository } from "../transactions/transactions.repository.js";
import { isBackupDue } from "../users/users.domain.js";
import type { UsersRepository } from "../users/users.repository.js";
import {
  balanceFromTotals,
  barsFor,
  compareSpending,
  comparisonRange,
  type DaySpent,
  homePeriodRanges,
  isMonthInRange,
  monthTotals,
  type PeriodRange,
  reportMonthRange,
  spanOf,
  spendingByCategory,
  trendMonths,
  trendSpending,
} from "./reports.domain.js";

export type ReportsService = ReturnType<typeof createReportsService>;

export type ReportsServiceDeps = {
  transactionsRepository: TransactionsRepository;
  billsRepository: BillsRepository;
  lendingRepository: LendingRepository;
  categoriesRepository: CategoriesRepository;
  usersRepository: UsersRepository;
  clock: Clock;
};

async function loadProfile({ usersRepository, clock }: ReportsServiceDeps, userId: string) {
  const profile = await usersRepository.findByUserId(userId);
  if (profile === null) throw new NotFoundError();
  return { ...profile, today: todayIn(profile.timezone, clock.now()) };
}

/** Loads the categories, and returns what adds their name, icon and colour to rows of ids. */
async function createLabeller({ categoriesRepository }: ReportsServiceDeps, userId: string) {
  const categories = await categoriesRepository.listByUser(userId);
  const byId = new Map<string, (typeof categories)[number]>(categories.map((c) => [c.id, c]));
  const labelRow = <T extends { categoryId: string }>(row: T) => {
    const category = byId.get(row.categoryId);
    return {
      ...row,
      categoryId: row.categoryId as CategoryId,
      name: category?.name ?? "",
      icon: category?.icon ?? PLAIN_LOOK.icon,
      colour: category?.colour ?? PLAIN_LOOK.colour,
    };
  };
  return <T extends { categoryId: string }>(rows: T[]) => rows.map(labelRow);
}

type Labeller = Awaited<ReturnType<typeof createLabeller>>;

/** One period's spending, categories and newest transactions, Lending included (FR-9.22). */
async function loadPeriod(
  { transactionsRepository }: ReportsServiceDeps,
  userId: string,
  { from, to, bars }: PeriodRange,
) {
  const [rows, recent] = await Promise.all([
    transactionsRepository.spentByCategory({ userId, from, to, includeLending: true }),
    transactionsRepository.listPage(userId, { limit: HOME_LIMITS.recent }, { from, to }),
  ]);
  const categories = spendingByCategory(rows);
  return (days: DaySpent[], label: Labeller): HomePeriod => ({
    from,
    to,
    spent: sumPaise(categories.map((category) => category.spent)),
    bars: barsFor(bars, days),
    categories: label(categories.slice(0, HOME_LIMITS.periodCategories)),
    otherSpent: sumPaise(
      categories.slice(HOME_LIMITS.periodCategories).map((category) => category.spent),
    ),
    recent: recent.items.map(toTransactionResponse),
  });
}

/** This month, this week and today (FR-12.3); one query adds up the days behind all the bars. */
async function loadPeriods(deps: ReportsServiceDeps, userId: string, today: CalendarDate) {
  const { month, week, day } = homePeriodRanges(today);
  const [days, toMonth, toWeek, toDay] = await Promise.all([
    deps.transactionsRepository.spentByDay({
      userId,
      ...spanOf(month, week),
      includeLending: true,
    }),
    loadPeriod(deps, userId, month),
    loadPeriod(deps, userId, week),
    loadPeriod(deps, userId, day),
  ]);
  return (label: Labeller): HomeResponse["periods"] => ({
    month: toMonth(days, label),
    week: toWeek(days, label),
    day: toDay(days, label),
  });
}

/**
 * Home (Spec Rule 12): the balance, and this month's spent, income, top 3 categories and 5 newest
 * transactions in the user's timezone. Home always includes Lending (FR-9.22), and its totals are
 * the Reports summary's for the current month. `periods` has the spending of this month, this week
 * and today. It also says whether to remind about a backup (FR-10.5).
 */
async function getHome(deps: ReportsServiceDeps, userId: string): Promise<HomeResponse> {
  const { transactionsRepository, billsRepository, lendingRepository } = deps;
  const profile = await loadProfile(deps, userId);
  const month = monthOf(profile.today);
  const { first, last } = monthBounds(month);
  const scope = { userId, from: first, to: last, includeLending: true };
  const [balanceTotals, totals, byCategory, recent, due, overdue, label, periods] =
    await Promise.all([
      transactionsRepository.balanceTotals(userId, profile.openingBalanceDate),
      transactionsRepository.totalsIn(scope),
      transactionsRepository.spentByCategory(scope),
      transactionsRepository.listPage(userId, { limit: HOME_LIMITS.recent }),
      billsRepository.listDue(userId, dueThrough(profile.today)),
      lendingRepository.listOverdue(userId, profile.today),
      createLabeller(deps, userId),
      loadPeriods(deps, userId, profile.today),
    ]);
  const top = spendingByCategory(byCategory).slice(0, HOME_LIMITS.topCategories);
  const { spent, income } = monthTotals(totals);
  return {
    balance: balanceFromTotals(profile.openingBalance, balanceTotals),
    month,
    spent,
    income,
    topCategories: label(top),
    recent: recent.items.map(toTransactionResponse),
    billsDue: due.map((bill) => toBillResponse(bill, profile.today)),
    overdueLending: overdue.map((record) => toLendingResponse(record, profile.today)),
    backupReminder: isBackupDue(profile, deps.clock.now()),
    periods: periods(label),
    hasTransactions: recent.items.length > 0,
  };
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
  const label = await createLabeller(deps, userId);
  const categories = label(spendingByCategory(byCategory));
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
  const label = await createLabeller(deps, userId);
  const categories = label(compareSpending(current, previous));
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
