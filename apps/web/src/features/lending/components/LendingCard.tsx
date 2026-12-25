import type { CalendarDate, LendingResponse } from "@money-manager/shared";
import { formatListDate } from "@money-manager/shared";
import { LENDING_LOOK } from "@money-manager/shared/icons";
import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { ProgressBar } from "@/components/ProgressBar.js";
import { Badge } from "@/components/ui/badge.js";
import { Card } from "@/components/ui/card.js";
import { dueLabel } from "@/features/bills/due-label.js";
import { CARD_LINK_CLASS } from "@/lib/card-list.js";
import { recordLine, repaidProgress } from "../lending-copy.js";

/** Overdue in words as well as colour (UI.md 8), Settled, or the due date as plain text. */
export function LendingStatus({ record, today }: { record: LendingResponse; today: CalendarDate }) {
  if (record.status === "settled") return <Badge variant="paused">Settled</Badge>;
  if (record.dueDate === null) return null;
  if (record.status === "overdue") {
    return <Badge variant="overdue">{dueLabel(record.dueDate, today)}</Badge>;
  }
  return (
    <span className="text-caption text-text-muted">{`Due ${formatListDate(record.dueDate)}`}</span>
  );
}

/**
 * One lending record on Plan → Lending (UI.md 3.5): who owes whom and what's left, how much is
 * repaid of the original, and its status. Opens the record.
 */
export function LendingCard({ record, today }: { record: LendingResponse; today: CalendarDate }) {
  const progress = repaidProgress(record);
  const settled = record.status === "settled";
  return (
    <Link to={`/plan/lending/${record.id}`} className={CARD_LINK_CLASS}>
      <Card className="flex h-full flex-col justify-between gap-4 p-4 text-text md:p-5">
        <span className="flex items-center gap-3">
          <IconTile icon={LENDING_LOOK.icon} colour={LENDING_LOOK.colour} />
          <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <span className="max-w-full truncate text-body">{recordLine(record)}</span>
            <LendingStatus record={record} today={today} />
          </span>
          <span className="text-heading">
            <Amount paise={settled ? record.amount : record.remaining} variant="total" />
          </span>
        </span>
        <ProgressBar percent={progress.percent} label={progress.label} />
      </Card>
    </Link>
  );
}
