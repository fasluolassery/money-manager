import { addDays, type CalendarDate, type HomeResponse } from "@money-manager/shared";
import { Link } from "react-router";
import { SectionCard } from "@/components/SectionCard.js";
import { TransactionRow } from "@/components/TransactionRow.js";
import { useCategories } from "@/features/categories/api.js";
import { dayLabel } from "@/features/transactions/group-by-day.js";

interface LatestCardProps {
  transactions: HomeResponse["recent"];
  /** Shown when the chosen period has none, such as "Nothing today yet." */
  emptyText: string;
  today: CalendarDate;
}

/** The chosen period's 5 newest transactions, with "See all" (FR-12.3, UI.md 3.1). */
export function LatestCard({ transactions, emptyText, today }: LatestCardProps) {
  const { data: categories } = useCategories();
  const byId = new Map(categories?.map((c) => [c.id as string, c]));
  return (
    <SectionCard
      title="Latest"
      action={
        <Link
          to="/transactions"
          className="relative text-label text-primary after:absolute after:-inset-3"
        >
          See all
        </Link>
      }
    >
      {transactions.length === 0 && <p className="py-3 text-body text-text-muted">{emptyText}</p>}
      <ul className="flex flex-col divide-y divide-border">
        {transactions.map((transaction) => (
          <li key={transaction.id}>
            <TransactionRow
              transaction={transaction}
              category={byId.get(transaction.categoryId)}
              dateLabel={dayLabel(transaction.date, today, addDays(today, -1))}
            />
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
