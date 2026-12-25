import type { ReportsSummaryResponse } from "@money-manager/shared";
import { Amount } from "@/components/Amount.js";
import { Card } from "@/components/ui/card.js";

/** Spent, income and left over for the month (FR-5.12); left over has its own sign (FR-14.3). */
export function SummaryTotals({ summary }: { summary: ReportsSummaryResponse }) {
  const totals = [
    { label: "Spent", paise: summary.spent, variant: "total" },
    { label: "Income", paise: summary.income, variant: "income" },
    { label: "Left over", paise: summary.leftOver, variant: "left-over" },
  ] as const;
  return (
    <Card className="flex flex-wrap justify-between gap-x-4 gap-y-3 p-4 md:p-5">
      {totals.map(({ label, paise, variant }) => (
        <div key={label} className="flex flex-col">
          <span className="text-label text-text-muted">{label}</span>
          <span className="text-heading">
            <Amount paise={paise} variant={variant} />
          </span>
        </div>
      ))}
    </Card>
  );
}
