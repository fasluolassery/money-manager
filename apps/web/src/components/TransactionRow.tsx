import type { TransactionResponse } from "@money-manager/shared";
import { Amount } from "@/components/Amount.js";

export interface TransactionRowProps {
  transaction: TransactionResponse;
  /** The transaction's category, when it's known. */
  category: { name: string; emoji: string } | undefined;
  /** How the date reads in this list, e.g. "Today" or "10 Nov 2026". */
  dateLabel: string;
}

/**
 * One transaction in a list (UI.md 5.3): the category's emoji, the payee (or the category's name),
 * the date, category and note underneath, and the amount on the right (Spec Rule 14).
 */
export function TransactionRow({ transaction, category, dateLabel }: TransactionRowProps) {
  const title = transaction.payee ?? category?.name ?? "Transaction";
  const details = [dateLabel, category?.name, transaction.note].filter(Boolean).join(" · ");
  return (
    <div className="flex min-h-14 items-center gap-3 py-2">
      <span className="text-heading" aria-hidden>
        {category?.emoji ?? "•"}
      </span>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-body text-text">{title}</span>
        <span className="truncate text-caption text-text-muted">{details}</span>
      </div>
      <Amount paise={transaction.amount} variant={transaction.type} />
    </div>
  );
}
