import { m } from "motion/react";
import { AddButton } from "@/components/AddButton.js";
import { Amount } from "@/components/Amount.js";
import { useHome } from "@/features/home/api.js";
import { type PeriodKey, spentLabel } from "@/features/home/periods.js";
import { useBottomSlot } from "@/lib/bottom-slot.js";
import { tabCrossFade } from "@/lib/motion.js";

interface HomeActionsProps {
  period: PeriodKey;
  /** While the period card, which has the same amount, is scrolled away. */
  showAmount: boolean;
}

/** Home's bottom part on phones: Add expense, and the amount while its card is out of view. */
export function HomeActions({ period, showAmount }: HomeActionsProps) {
  const { data: home } = useHome();
  // On laptops the sidebar has Add, and the card stays near.
  if (useBottomSlot() === null) return null;
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-3">
      {showAmount && home !== undefined && (
        <m.p
          variants={tabCrossFade}
          initial="hidden"
          animate="visible"
          className="flex flex-wrap items-baseline justify-between gap-x-3 px-1"
        >
          <span className="text-label text-text-muted">{spentLabel(period, home.month)}</span>
          <span className="text-heading">
            <Amount paise={home.periods[period].spent} variant="total" />
          </span>
        </m.p>
      )}
      <div className="flex">
        <AddButton size="wide" />
      </div>
    </div>
  );
}
