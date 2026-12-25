import {
  type BillResponse,
  type CalendarDate,
  formatListDate,
  type IconLook,
} from "@money-manager/shared";
import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { GROUP_ROW_CLASS, GROUP_ROW_PRESSABLE_CLASS } from "@/components/GroupCard.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Badge } from "@/components/ui/badge.js";
import { cn } from "@/lib/utils.js";
import { dueLabel } from "../due-label.js";

/** The bill's state in words, so colour is never the only signal (UI.md 8). */
export function BillStatusBadge({ bill, today }: { bill: BillResponse; today: CalendarDate }) {
  if (bill.status === "paused") return <Badge variant="paused">Paused</Badge>;
  if (bill.status === "overdue")
    return <Badge variant="overdue">{dueLabel(bill.nextDueDate, today)}</Badge>;
  if (bill.status === "upcoming")
    return <Badge variant="upcoming">{dueLabel(bill.nextDueDate, today)}</Badge>;
  return <span className="text-caption text-text-muted">{formatListDate(bill.nextDueDate)}</span>;
}

interface BillCardProps {
  bill: BillResponse;
  look: IconLook;
  today: CalendarDate;
}

/**
 * One bill in the Bills tab (UI.md 3.5): its category's icon, name, when it's due or that it's
 * overdue or paused, and the amount. Paused bills are muted. Opens the bill's detail.
 */
export function BillCard({ bill, look, today }: BillCardProps) {
  return (
    <Link
      to={`/plan/bills/${bill.id}`}
      className={cn(
        GROUP_ROW_CLASS,
        GROUP_ROW_PRESSABLE_CLASS,
        "min-h-16 flex-wrap gap-y-1 py-2.5",
        bill.status === "paused" && "opacity-60",
      )}
    >
      <IconTile icon={look.icon} colour={look.colour} />
      {/* At large text sizes the amount moves below, instead of over the badge. */}
      <span className="flex min-w-0 grow basis-24 flex-col items-start gap-1">
        <span className="max-w-full truncate text-body">{bill.name}</span>
        <BillStatusBadge bill={bill} today={today} />
      </span>
      <Amount paise={bill.amount} variant="expense" className="ml-auto" />
    </Link>
  );
}
