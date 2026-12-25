import {
  formatRupees,
  type Paise,
  type ReportsComparisonResponse,
  type ReportsSummaryResponse,
} from "@money-manager/shared";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Card } from "@/components/ui/card.js";

type Comparison = ReportsComparisonResponse["categories"][number];

/** More or less than the same days last month, in neutral grey: never red or green (UI.md 1.4). */
function Change({ row }: { row: Comparison | undefined }) {
  const change = row?.change ?? 0;
  const amount = formatRupees(Math.abs(change) as Paise);
  if (change === 0) {
    return (
      <span className="flex items-center gap-1 text-caption text-text-muted">
        <Minus aria-hidden className="size-4" />
        <span className="sr-only">Same as last month</span>
      </span>
    );
  }
  const Icon = change > 0 ? TrendingUp : TrendingDown;
  return (
    <span className="flex items-center gap-1 text-caption text-text-muted tabular-nums">
      <Icon aria-hidden className="size-4" />
      <span className="sr-only">{change > 0 ? "Up" : "Down"} </span>
      {amount}
    </span>
  );
}

interface CategoryBreakdownProps {
  summary: ReportsSummaryResponse;
  comparison: ReportsComparisonResponse | undefined;
}

/**
 * Every category with its icon, amount and share (FR-5.11, FR-9.24), and the change against the
 * same days of the month before (FR-5.16). The share and the change go on a second line, so the
 * name fits on a small phone (UI.md 3.4). This list is also the pie chart's text version.
 */
export function CategoryBreakdown({ summary, comparison }: CategoryBreakdownProps) {
  const byId = new Map(comparison?.categories.map((row) => [row.categoryId as string, row]));
  return (
    <section className="flex flex-col gap-2" aria-labelledby="by-category">
      <div className="flex items-baseline justify-between">
        <h2 id="by-category" className="text-heading text-text">
          By category
        </h2>
        <span className="text-caption text-text-muted">vs same days last month</span>
      </div>
      <Card className="px-4 py-2 md:px-5">
        <ul className="flex flex-col divide-y divide-border">
          {summary.categories.map((category) => (
            <li key={category.categoryId} className="flex min-h-12 items-center gap-3 py-2">
              <IconTile icon={category.icon} colour={category.colour} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body text-text">{category.name}</span>
                <span className="text-caption text-text-muted tabular-nums">{category.share}%</span>
              </span>
              <span className="flex flex-col items-end">
                <Amount paise={category.spent} variant="expense" />
                <Change row={byId.get(category.categoryId)} />
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
