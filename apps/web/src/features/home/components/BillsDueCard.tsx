import type { CalendarDate, HomeResponse } from "@money-manager/shared";
import * as React from "react";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { SectionCard } from "@/components/SectionCard.js";
import { Badge } from "@/components/ui/badge.js";
import { Button } from "@/components/ui/button.js";
import { billLook } from "@/features/bills/bill-look.js";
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
  return (
    <SectionCard title="Bills due">
      <ul className="flex flex-col divide-y divide-border">
        {bills.map((bill) => (
          <li key={bill.id} className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 py-2">
            <IconTile {...billLook(bill, categories)} />
            <span className="flex min-w-0 grow basis-24 flex-col items-start gap-1">
              <span className="max-w-full truncate text-body text-text">{bill.name}</span>
              <Badge variant={bill.status === "overdue" ? "overdue" : "upcoming"}>
                {dueLabel(bill.nextDueDate, today)}
              </Badge>
            </span>
            <span className="ml-auto flex items-center gap-3">
              <Amount paise={bill.amount} variant="expense" />
              <Button
                variant="secondary"
                className="h-11 min-w-11"
                onClick={() => setPaying(bill)}
                aria-label={`Pay ${bill.name}`}
              >
                Pay
              </Button>
            </span>
          </li>
        ))}
      </ul>

      <PayBillSheet bill={paying} today={today} onOpenChange={(open) => !open && setPaying(null)} />
    </SectionCard>
  );
}
