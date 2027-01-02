import {
  dayOfMonth,
  formatMonthName,
  type HomePeriod,
  type HomeResponse,
  type Month,
  monthOf,
  type Paise,
  weekdayName,
} from "@money-manager/shared";

/** Home's periods, in the order they are swiped through (FR-12.3). */
export const PERIOD_KEYS = ["month", "week", "day"] as const;
export type PeriodKey = (typeof PERIOD_KEYS)[number];

/** What a period is called on its own; the month also has its name. */
export const PERIOD_NAMES: Record<PeriodKey, string> = {
  month: "Month",
  week: "This week",
  day: "Today",
};

/** "Spent in November", "Spent this week" or "Spent today". */
export function spentLabel(period: PeriodKey, month: Month): string {
  if (period === "month") return `Spent in ${formatMonthName(month)}`;
  return period === "week" ? "Spent this week" : "Spent today";
}

/** One bar of a period's chart. */
export type PeriodBar = { key: string; label: string; name: string; paise: Paise };

function monthBars(bars: HomePeriod["bars"]): PeriodBar[] {
  return bars.map(({ from, to, spent }) => {
    const label = from === to ? `${dayOfMonth(from)}` : `${dayOfMonth(from)}–${dayOfMonth(to)}`;
    return { key: from, label, name: `${label} ${formatMonthName(monthOf(from))}`, paise: spent };
  });
}

function weekBars(bars: HomePeriod["bars"]): PeriodBar[] {
  return bars.map(({ from, spent }) => {
    const name = weekdayName(from);
    return { key: from, label: name.charAt(0), name, paise: spent };
  });
}

/** The month in blocks of days, the week by day, and today by category (FR-12.3, FR-14.7). */
export function periodBars(home: HomeResponse, period: PeriodKey): PeriodBar[] {
  const { bars, categories } = home.periods[period];
  if (period === "month") return monthBars(bars);
  if (period === "week") return weekBars(bars);
  return categories.map(({ categoryId, name, spent }) => ({
    key: categoryId,
    label: name,
    name,
    paise: spent,
  }));
}
