import { formatRupees, type TransactionResponse } from "@money-manager/shared";
import { type IconLook, PLAIN_LOOK } from "@money-manager/shared/icons";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Card } from "@/components/ui/card.js";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table.js";
import { useCategories } from "@/features/categories/api.js";
import { dayLabel, type TransactionDay, type TransactionDaysProps } from "../group-by-day.js";
import { SourceBadge } from "./SourceBadge.js";

type Category = IconLook & { name: string };

/** A day's date and what was spent, once, beside all of the day's rows (FR-12.4). */
function DayCell({ day, label }: { day: TransactionDay; label: string }) {
  return (
    // Its own background and layer keep the first row's hover and click area out of it.
    <TableHead
      scope="rowgroup"
      rowSpan={day.transactions.length}
      className="relative z-10 bg-surface py-3.5 pl-5 align-top"
    >
      <span className="block text-text">{label}</span>
      {day.spent > 0 && (
        <span className="block text-caption font-normal">{formatRupees(day.spent)} spent</span>
      )}
    </TableHead>
  );
}

interface TransactionCellsProps {
  transaction: TransactionResponse;
  category: Category | undefined;
  onOpen: () => void;
}

/** The category cell's button covers the whole row, so a click anywhere opens it. */
function TransactionCells({ transaction, category, onOpen }: TransactionCellsProps) {
  const { icon, colour } = category ?? PLAIN_LOOK;
  // The button speaks for the whole row, as it does in the list.
  const spoken = [transaction.payee, transaction.note, formatRupees(transaction.amount)]
    .filter(Boolean)
    .join(", ");
  return (
    <>
      <TableCell>
        <button
          type="button"
          onClick={onOpen}
          className="flex w-full items-center gap-3 text-left after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary"
        >
          <IconTile icon={icon} colour={colour} />
          <span className="truncate">{category?.name ?? "Transaction"}</span>
          <span className="sr-only">{`, ${spoken}`}</span>
        </button>
      </TableCell>
      <TableCell>
        <span className="flex items-center gap-2">
          <span className="truncate">{transaction.payee}</span>
          <SourceBadge source={transaction.source} />
        </span>
      </TableCell>
      <TableCell className="truncate text-text-muted">{transaction.note}</TableCell>
      <TableCell className="pr-5 text-right">
        <Amount paise={transaction.amount} variant={transaction.type} />
      </TableCell>
    </>
  );
}

/** The transactions as a table in the wide layout, grouped by date (FR-12.4, UI.md 3.8). */
export function TransactionTable({ days, today, yesterday, onOpen }: TransactionDaysProps) {
  const { data: categories } = useCategories();
  const byId = new Map(categories?.map((c) => [c.id as string, c]));
  return (
    <Card className="overflow-hidden">
      <Table className="table-fixed" aria-label="Transactions">
        <TableHeader>
          <tr>
            <TableHead className="w-38 pl-5">Date</TableHead>
            <TableHead className="w-48">Category</TableHead>
            <TableHead>Paid to</TableHead>
            <TableHead>Note</TableHead>
            <TableHead className="w-44 pr-5 text-right">Amount</TableHead>
          </tr>
        </TableHeader>
        {days.map((day) => (
          <TableBody key={day.date}>
            {day.transactions.map((transaction, index) => (
              <TableRow key={transaction.id} className="relative hover:bg-surface-muted">
                {index === 0 && <DayCell day={day} label={dayLabel(day.date, today, yesterday)} />}
                <TransactionCells
                  transaction={transaction}
                  category={byId.get(transaction.categoryId)}
                  onOpen={() => onOpen(transaction)}
                />
              </TableRow>
            ))}
          </TableBody>
        ))}
      </Table>
    </Card>
  );
}
