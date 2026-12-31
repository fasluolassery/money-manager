import { formatRupees, type ReportsSummaryResponse } from "@money-manager/shared";
import { Cell, Pie, PieChart, Tooltip } from "recharts";
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart.js";
import { pieSlices } from "../chart-data.js";

/**
 * The month's spending by category (FR-5.14), largest first, each in its category's colour (UI.md 4.10).
 * The month's total is in the middle. The category list under it is the text version (UI.md 8).
 */
export function SpendingPie({ summary }: { summary: ReportsSummaryResponse }) {
  const slices = pieSlices(summary.categories);
  return (
    <div className="relative mx-auto aspect-square max-h-64">
      {/* Before the chart, so a tooltip is drawn over it; the totals card says the same in text. */}
      <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-caption text-text-muted">Spent</span>
        <span className="text-heading text-text tabular-nums">{formatRupees(summary.spent)}</span>
      </div>
      <ChartContainer className="relative h-full">
        <PieChart accessibilityLayer={false}>
          <Pie
            data={slices}
            dataKey="spent"
            nameKey="name"
            innerRadius="70%"
            outerRadius="96%"
            strokeWidth={2}
            rootTabIndex={-1}
            isAnimationActive={false}
          >
            {slices.map((slice) => (
              <Cell key={slice.key} fill={slice.fill} stroke="var(--surface)" />
            ))}
          </Pie>
          <Tooltip content={<ChartTooltipContent />} />
        </PieChart>
      </ChartContainer>
    </div>
  );
}
