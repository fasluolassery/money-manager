import type { CalendarDate, HomeResponse } from "@money-manager/shared";
import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { Badge } from "@/components/ui/badge.js";
import { Card } from "@/components/ui/card.js";
import { dueLabel } from "@/features/bills/due-label.js";

type Record = HomeResponse["overdueLending"][number];

/** "Rahul owes you" or "You owe Vikram", as UI.md 3.1 words it (glossary: "lending record"). */
function owedLine(record: Record): string {
  return record.direction === "lent" ? `${record.person} owes you` : `You owe ${record.person}`;
}

interface OverdueLendingCardProps {
  records: HomeResponse["overdueLending"];
  today: CalendarDate;
}

/**
 * Lending records past their due date and not settled, each opening its record (FR-12.3, FR-8.7,
 * UI.md 3.1). Shows what's still owed; overdue is in words as well as the alert colour (UI.md 8).
 * With nothing overdue the card is hidden (UI.md 3).
 */
export function OverdueLendingCard({ records, today }: OverdueLendingCardProps) {
  if (records.length === 0) return null;
  return (
    <section className="flex flex-col gap-2" aria-labelledby="overdue-lending">
      <h2 id="overdue-lending" className="text-heading text-text">
        Overdue lending
      </h2>
      <Card className="px-4 py-2 md:px-5">
        <ul className="flex flex-col divide-y divide-border">
          {records.map((record) => (
            <li key={record.id}>
              <Link
                to={`/plan/lending/${record.id}`}
                className="flex min-h-14 items-center gap-3 py-2 text-text"
              >
                <span className="text-heading" aria-hidden>
                  🤝
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="truncate text-body">{owedLine(record)}</span>
                  {record.dueDate !== null && (
                    <Badge variant="overdue" className="self-start">
                      {dueLabel(record.dueDate, today)}
                    </Badge>
                  )}
                </span>
                <Amount paise={record.remaining} variant="expense" />
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
