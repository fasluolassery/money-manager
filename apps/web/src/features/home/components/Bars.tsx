import { formatRupees, type Paise, sharePercent } from "@money-manager/shared";
import type { PeriodBar } from "@/features/home/periods.js";

/** The smallest bar that still shows, as a percent; nothing spent has no bar at all. */
const SMALLEST_BAR = 4;

/** Upright bars against the largest one. Screen readers get each bar's name and amount. */
export function Bars({ bars }: { bars: PeriodBar[] }) {
  const largest = Math.max(...bars.map((bar) => bar.paise)) as Paise;
  const heightOf = (paise: Paise) =>
    paise === 0 ? 0 : Math.max(SMALLEST_BAR, sharePercent(paise, largest));
  return (
    <ul className="flex h-28 justify-center gap-1.5">
      {bars.map((bar) => (
        <li key={bar.key} className="flex min-w-0 max-w-20 flex-1 flex-col gap-1.5">
          <span className="sr-only">{`${bar.name}: ${formatRupees(bar.paise)}`}</span>
          <span aria-hidden className="flex flex-1 items-end rounded-sm bg-surface-muted">
            <span
              className="w-full rounded-sm bg-primary"
              style={{ height: `${heightOf(bar.paise)}%` }}
            />
          </span>
          <span aria-hidden className="truncate text-center text-caption text-text-muted">
            {bar.label}
          </span>
        </li>
      ))}
    </ul>
  );
}
