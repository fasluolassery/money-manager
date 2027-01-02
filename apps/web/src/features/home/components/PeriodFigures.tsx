import { formatRupees, type HomeResponse, type Paise } from "@money-manager/shared";
import type { CSSProperties } from "react";
import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { type PeriodKey, periodBars, spentLabel } from "@/features/home/periods.js";
import { useCountUp } from "@/lib/use-count-up.js";
import { Bars } from "./Bars.js";

/**
 * One period's spending as the biggest number on screen, and its bars (FR-12.3). Spending counts
 * to a new value after a change, never on page load (UI.md 6.3). The month opens Reports (flow
 * 2.7): its link covers the whole card, which must be `relative`.
 */
export function PeriodFigures({ home, period }: { home: HomeResponse; period: PeriodKey }) {
  const spent = useCountUp(home.periods[period].spent) as Paise;
  const label = spentLabel(period, home.month);
  const bars = periodBars(home, period);
  return (
    <div className="@container flex flex-col gap-4">
      <div className="flex flex-col items-center gap-1">
        <span className="text-label text-text-muted">
          {period === "month" ? (
            <Link to={`/reports?month=${home.month}`} className="after:absolute after:inset-0">
              {label}
            </Link>
          ) : (
            label
          )}
        </span>
        {/* The size sits on a wrapper: merged into Amount, it would drop the amount's colour. */}
        <span
          className="text-display-fit"
          style={{ "--characters": formatRupees(spent).length } as CSSProperties}
        >
          <Amount paise={spent} variant="total" />
        </span>
      </div>
      {bars.length > 0 ? (
        <Bars bars={bars} />
      ) : (
        <p className="flex h-28 items-center justify-center text-body text-text-muted">
          Nothing spent yet
        </p>
      )}
    </div>
  );
}
