import {
  type CalendarDate,
  formatListDate,
  formatRupees,
  type TransactionResponse,
} from "@money-manager/shared";
import { TransactionRow } from "@/components/TransactionRow.js";
import { Badge } from "@/components/ui/badge.js";
import { Card } from "@/components/ui/card.js";
import { useCategories } from "@/features/categories/api.js";
import type { TransactionDay } from "../group-by-day.js";

const SOURCE_LABELS = { bill: "Bill", lending: "Lending" } as const;

/** "Today", "Yesterday" or "24 Nov 2026" (Spec Rule 14). */
export function dayLabel(date: CalendarDate, today: CalendarDate, yesterday: CalendarDate) {
  if (date === today) return "Today";
  if (date === yesterday) return "Yesterday";
  return formatListDate(date);
}

interface TransactionDayListProps {
  days: TransactionDay[];
  today: CalendarDate;
  yesterday: CalendarDate;
  onOpen: (transaction: TransactionResponse) => void;
}

/**
 * The transaction list grouped by date, each day with what was spent (FR-12.4, UI.md 3.3).
 * Every row opens its transaction; bill and lending ones carry a badge (Spec Rule 9).
 */
export function TransactionDayList({ days, today, yesterday, onOpen }: TransactionDayListProps) {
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
                {day.transactions.map((transaction) => {
                  const { kind } = transaction.source;
                  return (
                    <li key={transaction.id}>
                      <button
                        type="button"
                        className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        onClick={() => onOpen(transaction)}
                      >
                        <TransactionRow
                          transaction={transaction}
                          category={byId.get(transaction.categoryId)}
                          badge={
                            kind === "manual" ? undefined : (
                              <Badge variant="source">{SOURCE_LABELS[kind]}</Badge>
                            )
                          }
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        );
      })}
    </div>
  );
}
