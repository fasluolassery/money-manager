import { Progress } from "@/components/ui/progress.js";
import { cn } from "@/lib/utils.js";

export interface ProgressBarProps {
  // 0–100
  percent: number;
  label?: string;
  /** What's left, on the right under the bar, such as "₹6,000 to go". */
  detail?: string;
  className?: string;
}

/** A full-width bar with its value as text underneath (UI.md 5.3). */
export function ProgressBar({ percent, label, detail, className }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const displayValue = label ?? `${clamped}%`;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Progress value={clamped} aria-label={displayValue} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 tabular-nums">
        <span className="text-label text-text">{displayValue}</span>
        {detail !== undefined && <span className="text-caption text-text-muted">{detail}</span>}
      </div>
    </div>
  );
}
