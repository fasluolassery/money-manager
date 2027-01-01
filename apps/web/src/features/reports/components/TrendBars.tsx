import {
  formatRupees,
  formatRupeesCompact,
  type Paise,
  type ReportsTrendResponse,
} from "@money-manager/shared";
import { Bar, BarChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltipContent } from "@/components/ui/chart.js";
import { trendLabel } from "../chart-data.js";
import { monthLabel } from "./MonthPicker.js";

/**
 * Spending for each of the last 6 months (FR-5.15): one `primary` bar per month, the current
 * month drawn like the rest, compact axis labels and full amounts in the tooltip (UI.md 4.10).
 * A visually hidden list is the text version (UI.md 8).
 */
export function TrendBars({ months }: { months: ReportsTrendResponse["months"] }) {
  const all = months.map((m) => m.month);
  const data = months.map((m) => ({ name: trendLabel(m.month, all), spent: m.spent }));
  return (
    <div>
      <ChartContainer className="h-48">
        <BarChart
          data={data}
          margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
          accessibilityLayer={false}
        >
          <XAxis dataKey="name" tickLine={false} axisLine={false} stroke="var(--text-muted)" />
          <YAxis
            width={56}
            tickLine={false}
            axisLine={false}
            stroke="var(--text-muted)"
            tickFormatter={(value: number) => formatRupeesCompact(value as Paise)}
          />
          <Tooltip cursor={false} content={<ChartTooltipContent />} />
          <Bar
            dataKey="spent"
            name="Spent"
            fill="var(--primary)"
            radius={[6, 6, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ChartContainer>
      <ul className="sr-only">
        {months.map((m) => (
          <li key={m.month}>
            {monthLabel(m.month)}: {formatRupees(m.spent)}
          </li>
        ))}
      </ul>
    </div>
  );
}
