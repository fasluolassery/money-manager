import { formatRupees } from "@money-manager/shared";
import { TransactionRow } from "@/components/TransactionRow.js";
import { Card } from "@/components/ui/card.js";
import { useCategories } from "@/features/categories/api.js";
import { dayLabel, type TransactionDaysProps } from "../group-by-day.js";
import { SourceBadge } from "./SourceBadge.js";

/**
 * The transaction list grouped by date, each day with what was spent (FR-12.4, UI.md 3.3).
 * Every row opens its transaction; bill and lending ones carry a badge (Spec Rule 9).
 */
export function TransactionDayList({ days, today, yesterday, onOpen }: TransactionDaysProps) {
  const { data: categories } = useCategories();
  const byId = new Map(categories?.map((c) => [c.id as string, c]));
  return (
    <div className="flex flex-col gap-4">
      {days.map((day) => {
        const label = dayLabel(day.date, today, yesterday);
        return (
          <section key={day.date} className="flex flex-col gap-2" aria-label={label}>
            <div className="flex items-baseline justify-between px-1">
              <h2 className="text-label text-text">{label}</h2>
              {day.spent > 0 && (
                <span className="text-caption text-text-muted">
                  {formatRupees(day.spent)} spent
                </span>
              )}
            </div>
            <Card className="px-4 py-1 md:px-5">
              <ul className="flex flex-col divide-y divide-border">
                {day.transactions.map((transaction) => (
                  <li key={transaction.id}>
                    <button
                      type="button"
                      className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      onClick={() => onOpen(transaction)}
                    >
                      <TransactionRow
                        transaction={transaction}
                        category={byId.get(transaction.categoryId)}
                        badge={<SourceBadge source={transaction.source} />}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        );
      })}
    </div>
  );
}
