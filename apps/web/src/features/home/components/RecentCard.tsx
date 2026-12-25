import { type CalendarDate, formatListDate, type HomeResponse } from "@money-manager/shared";
import { Link } from "react-router";
import { TransactionRow } from "@/components/TransactionRow.js";
import { Card } from "@/components/ui/card.js";
import { useCategories } from "@/features/categories/api.js";

interface RecentCardProps {
  transactions: HomeResponse["recent"];
  today: CalendarDate;
}

/** The 5 newest transactions with "See all" (FR-12.3, UI.md 3.1). */
export function RecentCard({ transactions, today }: RecentCardProps) {
  const { data: categories } = useCategories();
  const byId = new Map(categories?.map((c) => [c.id as string, c]));
  return (
    <section className="flex flex-col gap-2" aria-labelledby="recent">
      <div className="flex items-baseline justify-between">
        <h2 id="recent" className="text-heading text-text">
          Recent
        </h2>
        <Link
          to="/transactions"
          className="relative text-label text-primary after:absolute after:-inset-3"
        >
          See all
        </Link>
      </div>
      <Card className="px-4 py-2 md:px-5">
        <ul className="flex flex-col divide-y divide-border">
          {transactions.map((transaction) => (
            <li key={transaction.id}>
              <TransactionRow
                transaction={transaction}
                category={byId.get(transaction.categoryId)}
                dateLabel={transaction.date === today ? "Today" : formatListDate(transaction.date)}
              />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
