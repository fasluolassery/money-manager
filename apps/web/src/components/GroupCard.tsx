import type { ReactNode } from "react";
import { Card } from "@/components/ui/card.js";

/** One row of a `GroupCard`: as wide as the card, so its hover and focus reach the edges. */
export const GROUP_ROW_CLASS =
  "flex min-h-14 w-full items-center gap-3 px-4 text-left text-body text-text md:px-5";

/** Added to rows that can be pressed. */
export const GROUP_ROW_PRESSABLE_CLASS =
  "transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

/** A small title over a card of rows, as in Settings and Categories (UI.md 3.7, 3.14). */
export function GroupCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="px-1 text-label text-text-muted">{title}</h2>
      <Card className="divide-y divide-border overflow-hidden">{children}</Card>
    </section>
  );
}
