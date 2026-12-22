import type { CalendarDate, HomeResponse } from "@money-manager/shared";
import * as React from "react";
import { Amount } from "@/components/Amount.js";
import { Badge } from "@/components/ui/badge.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { PayBillSheet } from "@/features/bills/components/PayBillSheet.js";
import { dueLabel } from "@/features/bills/due-label.js";
import { useCategories } from "@/features/categories/api.js";

type Bill = HomeResponse["billsDue"][number];

interface BillsDueCardProps {
  bills: HomeResponse["billsDue"];
  today: CalendarDate;
}

/**
 * Upcoming and overdue bills, each with a Pay shortcut (FR-12.3, UI.md 3.1, 2.4). Overdue reads
 * in the alert colour and says so in words; with nothing due the card is hidden (UI.md 3).
 */
export function BillsDueCard({ bills, today }: BillsDueCardProps) {
  const { data: categories } = useCategories();
  const [paying, setPaying] = React.useState<Bill | null>(null);
  if (bills.length === 0) return null;
  const emojiOf = new Map(categories?.map((c) => [c.id as string, c.emoji]));
  return (
    <section className="flex flex-col gap-2" aria-labelledby="bills-due">
      <h2 id="bills-due" className="text-heading text-text">
        Bills due
      </h2>
      <Card className="px-4 py-2 md:px-5">
        <ul className="flex flex-col divide-y divide-border">
          {bills.map((bill) => (
            <li key={bill.id} className="flex min-h-14 items-center gap-3 py-2">
              <span className="text-heading" aria-hidden>
                {emojiOf.get(bill.categoryId) ?? "🧾"}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-body text-text">{bill.name}</span>
                <span className="flex items-center gap-2">
                  <Badge variant={bill.status === "overdue" ? "overdue" : "upcoming"}>
                    {dueLabel(bill.nextDueDate, today)}
                  </Badge>
                  <span className="text-caption">
                    <Amount paise={bill.amount} variant="expense" />
                  </span>
                </span>
              </span>
              <Button
                variant="secondary"
                className="h-11 min-w-11"
                onClick={() => setPaying(bill)}
                aria-label={`Pay ${bill.name}`}
              >
                Pay
              </Button>
            </li>
          ))}
        </ul>
      </Card>
      <PayBillSheet bill={paying} today={today} onOpenChange={(open) => !open && setPaying(null)} />
    </section>
  );
}
