import { formatRupees, type TransactionResponse } from "@money-manager/shared";
import type { IconLook } from "@money-manager/shared/icons";
import { SectionCard } from "@/components/SectionCard.js";
import { TransactionRow } from "@/components/TransactionRow.js";
import { useCategories } from "@/features/categories/api.js";
import { dayLabel, type TransactionDaysProps } from "../group-by-day.js";
import { SourceBadge } from "./SourceBadge.js";
import { SwipeRow } from "./SwipeRow.js";

interface DayRowProps {
  transaction: TransactionResponse;
  category: (IconLook & { name: string }) | undefined;
  onOpen: () => void;
  onDelete: (putBack: () => void) => void;
}

/** One row, as wide as its card. Only what I entered myself can be swiped away (Spec Rule 9). */
function DayRow({ transaction, category, onOpen, onDelete }: DayRowProps) {
  const row = (
    <button
      type="button"
      className="w-full px-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary md:px-5"
      onClick={onOpen}
    >
      <TransactionRow
        transaction={transaction}
        category={category}
        badge={<SourceBadge source={transaction.source} />}
      />
    </button>
  );
  if (transaction.source.kind !== "manual") return row;
  return <SwipeRow onDelete={onDelete}>{row}</SwipeRow>;
}

/**
 * The transactions as one card per day, with what was spent (FR-12.4, UI.md 3.3). Every row opens
 * its transaction; bill and lending ones carry a badge (Spec Rule 9).
 */
export function TransactionDayList(props: TransactionDaysProps) {
  const { days, today, yesterday, onOpen, onDelete } = props;
  const { data: categories } = useCategories();
  const byId = new Map(categories?.map((c) => [c.id as string, c]));
  return (
    <div className="flex flex-col gap-3">
      {days.map((day) => (
        <SectionCard
          key={day.date}
          title={dayLabel(day.date, today, yesterday)}
          action={
            day.spent > 0 && (
              <span className="text-label text-text-muted">{formatRupees(day.spent)} spent</span>
            )
          }
        >
          <ul className="-mx-4 -mb-2 flex flex-col divide-y divide-border overflow-hidden rounded-b-[var(--radius-lg)] md:-mx-5 md:-mb-3">
            {day.transactions.map((transaction) => (
              <li key={transaction.id}>
                <DayRow
                  transaction={transaction}
                  category={byId.get(transaction.categoryId)}
                  onOpen={() => onOpen(transaction)}
                  onDelete={(putBack) => onDelete(transaction, putBack)}
                />
              </li>
            ))}
          </ul>
        </SectionCard>
      ))}
    </div>
  );
}
