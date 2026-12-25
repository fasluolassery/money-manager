import {
  type Month,
  type Paise,
  type ReportsSummaryResponse,
  sumPaise,
} from "@money-manager/shared";

/** The pie shows the 8 largest categories; the rest share one slice (UI.md 4.1). */
export const PIE_SLICES = 8;
/** Not "Other", which is a real default category (UI.md 4.1). */
export const EVERYTHING_ELSE = "Everything else";

export type PieSlice = { key: string; name: string; spent: Paise; fill: string };

/** Pie slices, largest first, each in its category's own colour (FR-5.14, UI.md 4.10). */
export function pieSlices(categories: ReportsSummaryResponse["categories"]): PieSlice[] {
  const top = categories.slice(0, PIE_SLICES).map((category) => ({
    key: category.categoryId,
    name: category.name,
    spent: category.spent,
    fill: `var(--icon-${category.colour})`,
  }));
  const rest = categories.slice(PIE_SLICES);
  if (rest.length === 0) return top;
  // The grouped slice is a neutral grey, since it's no category.
  const spent = sumPaise(rest.map((c) => c.spent));
  return [
    ...top,
    { key: "everything-else", name: EVERYTHING_ELSE, spent, fill: "var(--text-muted)" },
  ];
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Bar labels: "Nov", or "Nov '26" when the months span two years (UI.md 4.10). */
export function trendLabel(month: Month, months: readonly Month[]): string {
  const years = new Set(months.map((m) => m.slice(0, 4)));
  const short = SHORT_MONTHS[Number(month.slice(5, 7)) - 1] ?? "";
  return years.size > 1 ? `${short} '${month.slice(2, 4)}` : short;
}
