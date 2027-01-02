import { formatMonthName, type HomeResponse } from "@money-manager/shared";
import { useId } from "react";
import { Amount } from "@/components/Amount.js";
import { Card } from "@/components/ui/card.js";

/**
 * The overall balance as "In hand now", with this month's income beside it (FR-9.13, FR-12.3).
 * Neither changes with the period chosen above.
 */
export function InHandCard({ home }: { home: HomeResponse }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <Card className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-4 py-3.5 md:px-5">
        <span className="flex flex-col">
          <span id={id} className="text-label text-text-muted">
            In hand now
          </span>
          <span className="text-title">
            <Amount paise={home.balance} variant="balance" />
          </span>
        </span>
        <span className="flex flex-col">
          <span className="text-label text-text-muted">
            Income in {formatMonthName(home.month)}
          </span>
          <span className="text-heading">
            <Amount paise={home.income} variant="income" />
          </span>
        </span>
      </Card>
    </section>
  );
}
