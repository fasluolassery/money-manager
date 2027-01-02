import { formatRupees, type Paise } from "@money-manager/shared";
import type * as React from "react";
import { ResponsiveContainer, type TooltipContentProps } from "recharts";
import { cn } from "@/lib/utils.js";

/**
 * shadcn/ui-style Chart container (UI.md 5.5, 4.10): sizes the Recharts chart to its parent and
 * hides it from assistive technology, because every chart sits next to a text version (UI.md 8).
 * So a chart must not take the focus: it turns off Recharts' own keyboard layer.
 */
export function ChartContainer({
  className,
  children,
}: {
  className?: string;
  children: React.ReactElement;
}) {
  return (
    <div className={cn("w-full text-caption text-text-muted", className)} aria-hidden="true">
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

/** The tooltip: the label and the full amount, as Spec Rule 14 formats it (UI.md 4.10). */
export function ChartTooltipContent({
  active,
  payload,
  label,
}: Partial<TooltipContentProps<number, string>>) {
  const item = payload?.[0];
  if (!active || item === undefined) return null;
  return (
    <div className="rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-2 shadow-float">
      <p className="text-caption text-text-muted">{item.name ?? label}</p>
      <p className="text-label text-text tabular-nums">
        {formatRupees(Number(item.value) as Paise)}
      </p>
    </div>
  );
}
