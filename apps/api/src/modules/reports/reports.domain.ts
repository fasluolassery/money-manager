import {
  addDays,
  addMonths,
  type CalendarDate,
  dayInMonth,
  dayOfMonth,
  type Month,
  monthBlocks,
  monthBounds,
  monthOf,
  type Paise,
  sharePercent,
  subtractPaise,
  sumPaise,
  type TransactionType,
  weekBounds,
} from "@money-manager/shared";

/** The parts of a transaction the balance looks at. */
export type BalanceTransaction = {
  type: TransactionType;
  amount: Paise;
  date: CalendarDate;
  deletedAt: Date | null;
};

/** Income and expense totals of the transactions that count toward the balance. */
export type BalanceTotals = { income: Paise; expense: Paise };

/**
 * Whether a transaction counts toward the balance: dated on or after the opening balance date
 * (FR-9.15) and not in the Trash (FR-9.17). Lending transactions count like any other.
 */
export function countsTowardBalance(
  transaction: Pick<BalanceTransaction, "date" | "deletedAt">,
  openingDate: CalendarDate,
): boolean {
  return transaction.deletedAt === null && transaction.date >= openingDate;
}

/** balance = opening balance + income − expenses; it may be negative (FR-9.13, FR-9.16). */
export function balanceFromTotals(openingBalance: Paise, totals: BalanceTotals): Paise {
  return subtractPaise(sumPaise([openingBalance, totals.income]), totals.expense);
}

/** The overall balance from a list of transactions (Spec Rule 9, Overall balance). */
export function calculateBalance(
  openingBalance: Paise,
  openingDate: CalendarDate,
  transactions: readonly BalanceTransaction[],
): Paise {
  const counted = transactions.filter((t) => countsTowardBalance(t, openingDate));
  const totalOf = (type: TransactionType) =>
    sumPaise(counted.filter((t) => t.type === type).map((t) => t.amount));
  return balanceFromTotals(openingBalance, {
    income: totalOf("income"),
    expense: totalOf("expense"),
  });
}

/** Both ends included. */
export type DateRange = { from: CalendarDate; to: CalendarDate };

/** The chosen month's range and the earlier month's range it is compared with. */
export type ComparisonRange = { current: DateRange; previous: DateRange };

/**
 * The date ranges the month comparison uses (FR-5.16, FR-9.23). The current month runs from the
 * 1st to today and is compared with the same days of the month before, stopping at that month's
 * last day if it is shorter. A past month is compared in full with the full month before.
 */
export function comparisonRange(month: Month, today: CalendarDate): ComparisonRange {
  const current = monthBounds(month);
  const previous = monthBounds(addMonths(month, -1));
  if (monthOf(today) !== month) {
    return { current: { from: current.first, to: current.last }, previous: toRange(previous) };
  }
  return {
    current: { from: current.first, to: today },
    previous: { from: previous.first, to: dayInMonth(monthOf(previous.first), dayOfMonth(today)) },
  };
}

const toRange = ({ first, last }: { first: CalendarDate; last: CalendarDate }): DateRange => ({
  from: first,
  to: last,
});

/** The `count` months ending with `endMonth`, oldest first, for the bar chart (FR-5.15). */
export function trendMonths(endMonth: Month, count: number): Month[] {
  return Array.from({ length: count }, (_, index) => addMonths(endMonth, index - count + 1));
}

/** A month's spent, income and left over (Spec Rule 9, Counting money; FR-5.12). */
export type MonthTotals = { spent: Paise; income: Paise; leftOver: Paise };

/** Spent is the expense total; left over is income − spent and may be negative (FR-9.19). */
export function monthTotals(totals: BalanceTotals): MonthTotals {
  return {
    spent: totals.expense,
    income: totals.income,
    leftOver: subtractPaise(totals.income, totals.expense),
  };
}

/** One of Home's periods and the bars it is drawn with (FR-12.3). */
export type PeriodRange = DateRange & { bars: DateRange[] };

/** This month in blocks, this week in days, and today, which has no bars (FR-12.3, FR-14.7). */
export function homePeriodRanges(today: CalendarDate) {
  const month = monthOf(today);
  const week = toRange(weekBounds(today));
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(week.from, index));
  return {
    month: { ...toRange(monthBounds(month)), bars: monthBlocks(month).map(toRange) },
    week: { ...week, bars: weekDays.map((day) => ({ from: day, to: day })) },
    day: { from: today, to: today, bars: [] },
  } satisfies Record<string, PeriodRange>;
}

/** The one range from the earlier start to the later end of two ranges. */
export function spanOf(a: DateRange, b: DateRange): DateRange {
  const starts = a.from <= b.from ? a : b;
  const ends = a.to >= b.to ? a : b;
  return { from: starts.from, to: ends.to };
}

/** One day's spending, as the database adds it up. */
export type DaySpent = { date: CalendarDate; spent: Paise };

/** The spending in each range, in order; a range with none shows 0 (FR-12.3). */
export function barsFor(ranges: readonly DateRange[], days: readonly DaySpent[]) {
  return ranges.map(({ from, to }) => {
    const inside = days.filter((day) => day.date >= from && day.date <= to);
    return { from, to, spent: sumPaise(inside.map((day) => day.spent)) };
  });
}

/** One category's spending, as the database adds it up. */
export type CategorySpent = { categoryId: string; spent: Paise };

/** One category's spending and its share of the month's spending. */
export type CategoryShare = CategorySpent & { share: number };

const bySpentThenId = (a: CategorySpent, b: CategorySpent) =>
  b.spent - a.spent || a.categoryId.localeCompare(b.categoryId);

/**
 * Categories ranked by spent, most first (top categories, FR-9.19), each with its share of the
 * total as a whole percent (FR-5.11, FR-9.24). Categories with nothing spent are left out.
 */
export function spendingByCategory(rows: readonly CategorySpent[]): CategoryShare[] {
  const spending = rows.filter((row) => row.spent > 0);
  const total = sumPaise(spending.map((row) => row.spent));
  return [...spending]
    .sort(bySpentThenId)
    .map((row) => ({ ...row, share: sharePercent(row.spent, total) }));
}

const NOTHING = 0 as Paise;

/** One category's spending in both ranges of the month comparison. */
export type CategoryComparison = CategorySpent & { previousSpent: Paise; change: Paise };

/**
 * Per-category spending in the chosen range against the earlier range (FR-5.16). Every category
 * with spending in either range appears; one missing from a range spent 0 there. Ranked by spent
 * in the chosen range, then by the earlier range.
 */
export function compareSpending(
  current: readonly CategorySpent[],
  previous: readonly CategorySpent[],
): CategoryComparison[] {
  const spentIn = (rows: readonly CategorySpent[]) =>
    new Map(rows.map((row) => [row.categoryId, row.spent]));
  const now = spentIn(current);
  const before = spentIn(previous);
  const ids = new Set([...now.keys(), ...before.keys()]);
  return [...ids]
    .map((categoryId) => {
      const spent = now.get(categoryId) ?? NOTHING;
      const previousSpent = before.get(categoryId) ?? NOTHING;
      return { categoryId, spent, previousSpent, change: subtractPaise(spent, previousSpent) };
    })
    .filter((row) => row.spent > 0 || row.previousSpent > 0)
    .sort((a, b) => b.spent - a.spent || b.previousSpent - a.previousSpent || bySpentThenId(a, b));
}

/** One month's spending in the trend. */
export type MonthSpent = { month: Month; spent: Paise };

/** Spending for each month in order; a month with no spending shows 0 (FR-5.15). */
export function trendSpending(months: readonly Month[], rows: readonly MonthSpent[]): MonthSpent[] {
  const spent = new Map(rows.map((row) => [row.month, row.spent]));
  return months.map((month) => ({ month, spent: spent.get(month) ?? NOTHING }));
}

/** The months the Reports picker may show (FR-5.13, D-23). */
export type MonthRange = { firstMonth: Month; lastMonth: Month };

/**
 * From the earliest month with data (the first transaction's or the opening balance date's,
 * whichever is earlier) up to the current month (FR-5.13). Never starts after the current month.
 */
export function reportMonthRange(
  openingDate: CalendarDate,
  earliestTransaction: CalendarDate | null,
  today: CalendarDate,
): MonthRange {
  const dates = [
    openingDate,
    today,
    ...(earliestTransaction === null ? [] : [earliestTransaction]),
  ];
  const earliest = dates.reduce((a, b) => (b < a ? b : a));
  return { firstMonth: monthOf(earliest), lastMonth: monthOf(today) };
}

/** Whether a month is one the picker may show (FR-5.13). */
export function isMonthInRange(month: Month, range: MonthRange): boolean {
  return month >= range.firstMonth && month <= range.lastMonth;
}
