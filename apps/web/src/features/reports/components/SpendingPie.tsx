import type { ReportsSummaryResponse } from "@money-manager/shared";
import { Cell, Pie, PieChart, Tooltip } from "recharts";
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart.js";
import { pieSlices } from "../chart-data.js";

/**
 * The month's spending by category (FR-5.14), largest first, each in its category's colour (UI.md 4.10).
 * The category list under it is the text version (UI.md 8).
 */
export function SpendingPie({ categories }: { categories: ReportsSummaryResponse["categories"] }) {
  const slices = pieSlices(categories);
  return (
    <ChartContainer className="mx-auto aspect-square max-h-64">
      <PieChart>
        <Pie
          data={slices}
          dataKey="spent"
          nameKey="name"
          innerRadius="55%"
          strokeWidth={2}
          isAnimationActive={false}
        >
          {slices.map((slice) => (
            <Cell key={slice.key} fill={slice.fill} stroke="var(--surface)" />
          ))}
        </Pie>
        <Tooltip content={<ChartTooltipContent />} />
      </PieChart>
    </ChartContainer>
  );
}
