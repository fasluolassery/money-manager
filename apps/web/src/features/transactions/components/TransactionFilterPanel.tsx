import { type CalendarDate, fromLocalDate, toLocalDate } from "@money-manager/shared";
import { CategoryPicker } from "@/components/CategoryPicker.js";
import { DateField } from "@/components/DateField.js";
import { Card } from "@/components/ui/card.js";
import { useCategories } from "@/features/categories/api.js";
import type { FilterState } from "../use-transaction-filters.js";

const asDate = (day: CalendarDate | undefined) =>
  day === undefined ? undefined : toLocalDate(day);
const asDay = (date: Date | undefined) => (date === undefined ? undefined : fromLocalDate(date));

/** Category and a date range; an end before the start can't be: the newer pick stays (FR-5.10). */
export function TransactionFilterPanel({ state, today }: { state: FilterState; today: Date }) {
  const { data: categories = [] } = useCategories();
  const { filters, change } = state;
  const pickFrom = (date: Date | undefined) => {
    const from = asDay(date);
    const endBefore = from !== undefined && filters.to !== undefined && filters.to < from;
    change(endBefore ? { from, to: undefined } : { from });
  };
  const pickTo = (date: Date | undefined) => {
    const to = asDay(date);
    const startAfter = to !== undefined && filters.from !== undefined && filters.from > to;
    change(startAfter ? { from: undefined, to } : { to });
  };
  return (
    <Card className="flex flex-col gap-5 p-4 md:p-5">
      <CategoryPicker
        compact
        label="Category"
        categories={categories}
        value={filters.categoryId ?? null}
        onChange={(categoryId) =>
          change({ categoryId: categoryId === filters.categoryId ? undefined : categoryId })
        }
      />
      <div className="grid gap-4 md:grid-cols-2">
        <DateField
          label="From"
          value={asDate(filters.from)}
          onChange={pickFrom}
          today={today}
          disableFuture
        />
        <DateField
          label="To"
          value={asDate(filters.to)}
          onChange={pickTo}
          today={today}
          disableFuture
        />
      </div>
    </Card>
  );
}
