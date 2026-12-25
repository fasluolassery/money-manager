import { formatMonthName, type HomeResponse, type Paise } from "@money-manager/shared";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { Card } from "@/components/ui/card.js";
import { useCountUp } from "@/lib/use-count-up.js";

function Figure({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="flex flex-col">
      <span className="text-label text-text-muted">{label}</span>
      <span className="text-heading">{children}</span>
    </span>
  );
}

/**
 * Home's top card (UI.md 3.1): this month's spending as the biggest number on screen, with the
 * balance and income under it (FR-12.3). Spending counts to a new value after a change,
 * never on page load (UI.md 6.3). Tapping it opens Reports for this month (flow 2.7).
 */
export function HomeSummaryCard({ home }: { home: HomeResponse }) {
  const spent = useCountUp(home.spent) as Paise;
  return (
    <Link
      to={`/reports?month=${home.month}`}
      className="block rounded-[var(--radius-lg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <Card className="flex flex-col gap-4 p-4 md:p-5">
        <div className="flex flex-col gap-1">
          <span className="text-label text-text-muted">Spent in {formatMonthName(home.month)}</span>
          {/* The size sits on a wrapper: merged into Amount, `text-display` would drop its colour. */}
          <span className="text-display font-semibold">
            <Amount paise={spent} variant="total" />
          </span>
        </div>
        <div className="flex flex-wrap gap-x-10 gap-y-3 border-t border-border pt-4">
          <Figure label="Balance">
            <Amount paise={home.balance} variant="balance" />
          </Figure>
          <Figure label="Income">
            <Amount paise={home.income} variant="income" />
          </Figure>
        </div>
      </Card>
    </Link>
  );
}
