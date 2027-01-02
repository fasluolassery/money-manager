import { formatRupees, type Paise } from "@money-manager/shared";
import type { CSSProperties, ReactNode } from "react";
import { Amount } from "@/components/Amount.js";
import { Card } from "@/components/ui/card.js";

/** A page's main figure: a small label over a big centred amount that shrinks to fit (UI.md 5.3). */
export function BigAmount({ label, paise }: { label: ReactNode; paise: Paise }) {
  return (
    <div className="@container flex flex-col items-center gap-1">
      <span className="text-label text-text-muted">{label}</span>
      {/* The size sits on a wrapper: merged into Amount, it would drop the amount's colour. */}
      <span
        className="text-display-fit"
        style={{ "--characters": formatRupees(paise).length } as CSSProperties}
      >
        <Amount paise={paise} variant="total" />
      </span>
    </div>
  );
}

/** The one total a list starts with, in a card of its own (UI.md 3.5). */
export function TotalCard(props: { label: string; paise: Paise }) {
  return (
    <Card className="px-4 py-6">
      <BigAmount {...props} />
    </Card>
  );
}
