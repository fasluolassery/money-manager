import { formatListDate, type TransactionResponse } from "@money-manager/shared";
import { ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { FIELD_ROW_CLASS } from "@/components/field-chrome.js";
import { GROUP_ROW_PRESSABLE_CLASS } from "@/components/GroupCard.js";
import { Card } from "@/components/ui/card.js";
import { useCategories } from "@/features/categories/api.js";
import { cn } from "@/lib/utils.js";
import { payeeLabel } from "../payee-label.js";

const CARD_CLASS = "divide-y divide-border overflow-hidden md:border md:border-border";

/** Where to change it. A payment knows its bill's list only, a lending one its record. */
function sourceOf({ source }: TransactionResponse) {
  if (source.kind === "bill") {
    return {
      note: "To change or undo it, open the bill on Plan.",
      link: { to: "/plan/bills", label: "Open Bills" },
    };
  }
  const note = "To change it, open the record.";
  if (source.recordId === undefined) return { note };
  return { note, link: { to: `/plan/lending/${source.recordId}`, label: "Open lending record" } };
}

/** A bill or lending transaction, read-only: its source owns it (Spec Rule 9). */
export function SourceDetails({ transaction }: { transaction: TransactionResponse }) {
  const { data: categories } = useCategories();
  const category = categories?.find((c) => (c.id as string) === transaction.categoryId);
  const { note, link } = sourceOf(transaction);
  const lines = [
    ["Category", category?.name],
    ["Date", formatListDate(transaction.date)],
    [payeeLabel(transaction.type), transaction.payee],
    ["Note", transaction.note],
  ].filter(([, value]) => Boolean(value));
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex justify-center px-4 py-8 text-title md:py-2">
        <Amount paise={transaction.amount} variant={transaction.type} className="text-display" />
      </Card>
      <Card className={CARD_CLASS}>
        <dl className="divide-y divide-border">
          {lines.map(([label, value]) => (
            <div key={label} className={FIELD_ROW_CLASS}>
              <dt className="shrink-0 text-label text-text-muted">{label}</dt>
              <dd className="min-w-0 grow break-words py-4 text-right text-body text-text">
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
      <p className="px-1 text-center text-caption text-text-muted">{note}</p>
      {link !== undefined && (
        <Card className={CARD_CLASS}>
          <Link
            to={link.to}
            className={cn(FIELD_ROW_CLASS, GROUP_ROW_PRESSABLE_CLASS, "text-body text-text")}
          >
            <span className="grow">{link.label}</span>
            <ChevronRight aria-hidden className="icon-content text-text-muted" />
          </Link>
        </Card>
      )}
    </div>
  );
}
