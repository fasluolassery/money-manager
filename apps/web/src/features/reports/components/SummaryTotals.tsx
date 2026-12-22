import type { ReportsSummaryResponse } from "@money-manager/shared";
import { Amount } from "@/components/Amount.js";
import { Card } from "@/components/ui/card.js";

/** Spent, income and left over for the month (FR-5.12); left over has its own sign (FR-14.3). */
export function SummaryTotals({ summary }: { summary: ReportsSummaryResponse }) {
  return (
    <Card className="grid grid-cols-2 gap-3 p-4 md:p-5">
      <div className="flex flex-col">
        <span className="text-caption text-text-muted">Spent</span>
        <span className="text-heading font-semibold">
          <Amount paise={summary.spent} variant="total" />
        </span>
      </div>
      <div className="flex flex-col">
        <span className="text-caption text-text-muted">Income</span>
        <span className="text-heading font-semibold">
          <Amount paise={summary.income} variant="income" />
        </span>
      </div>
      <div className="col-span-2 flex items-baseline justify-between">
        <span className="text-body text-text-muted">Left over</span>
        <span className="text-heading font-semibold">
          <Amount paise={summary.leftOver} variant="left-over" />
        </span>
      </div>
    </Card>
  );
}
