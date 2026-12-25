import type { TransactionResponse } from "@money-manager/shared";
import { type IconLook, PLAIN_LOOK } from "@money-manager/shared/icons";
import type { ReactNode } from "react";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";

export interface TransactionRowProps {
  transaction: TransactionResponse;
  /** The transaction's category, when it's known. */
  category: (IconLook & { name: string }) | undefined;
  /** How the date reads in this list, e.g. "Today" or "10 Nov 2026"; left out under a date heading. */
  dateLabel?: string;
  /** A tag after the title, such as "Bill" for a bill payment (UI.md 3.3). */
  badge?: ReactNode;
}

/**
 * One transaction in a list (UI.md 5.3): the category's icon, the payee (or the category's name),
 * the date, category (unless it's the title) and note underneath, and the amount on the right (Spec Rule 14).
 */
export function TransactionRow({ transaction, category, dateLabel, badge }: TransactionRowProps) {
  const title = transaction.payee ?? category?.name ?? "Transaction";
  const categoryName = transaction.payee === null ? undefined : category?.name;
  const details = [dateLabel, categoryName, transaction.note].filter(Boolean).join(" · ");
  const { icon, colour } = category ?? PLAIN_LOOK;
  return (
    <div className="flex min-h-14 items-center gap-3 py-2">
      <IconTile icon={icon} colour={colour} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate text-body text-text">{title}</span>
          {badge}
        </span>
        {details !== "" && <span className="truncate text-caption text-text-muted">{details}</span>}
      </div>
      <Amount paise={transaction.amount} variant={transaction.type} />
    </div>
  );
}
