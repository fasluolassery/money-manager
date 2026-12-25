import {
  type CalendarDate,
  fromLocalDate,
  TRANSACTION_SEARCH_MAX,
  type TransactionFilters,
  toLocalDate,
} from "@money-manager/shared";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { CategoryPicker } from "@/components/CategoryPicker.js";
import { DateField } from "@/components/DateField.js";
import { TextField } from "@/components/TextField.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { useCategories } from "@/features/categories/api.js";
import { useDebouncedValue } from "@/lib/use-debounced-value.js";
import type { useTransactionFilters } from "../use-transaction-filters.js";

const SEARCH_DELAY_MS = 300;

type FilterState = ReturnType<typeof useTransactionFilters>;

const asDate = (day: CalendarDate | undefined) =>
  day === undefined ? undefined : toLocalDate(day);
const asDay = (date: Date | undefined) => (date === undefined ? undefined : fromLocalDate(date));

/** Note or payee search, sent once typing pauses; Clear empties it too (FR-5.10). */
function SearchField({ state }: { state: FilterState }) {
  const [typed, setTyped] = useState(state.filters.q ?? "");
  const settled = useDebouncedValue(typed.trim(), SEARCH_DELAY_MS);
  const { change } = state;
  const q = state.filters.q ?? "";
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a settled search writes the URL
  useEffect(() => {
    if (settled !== q) change({ q: settled });
  }, [settled]);
  // A filter cleared elsewhere (Clear, a link) empties the field.
  useEffect(() => {
    if (q === "") setTyped((current) => (current.trim() === "" ? current : ""));
  }, [q]);
  return (
    <TextField
      label="Search"
      hideLabel
      className="min-w-40 flex-1"
      placeholder="Search note or payee"
      type="search"
      value={typed}
      // Cut here, not with `maxLength`, which also keeps space for a character counter.
      onChange={(event) => setTyped(event.target.value.slice(0, TRANSACTION_SEARCH_MAX))}
    />
  );
}

/** Category and a date range; picking a start after the end clears the end (FR-5.10). */
function FilterPanel({ state, today }: { state: FilterState; today: Date }) {
  const { data: categories = [] } = useCategories();
  const { filters, change } = state;
  const pickFrom = (date: Date | undefined) => {
    const from = asDay(date);
    const endBefore = from !== undefined && filters.to !== undefined && filters.to < from;
    change(endBefore ? { from, to: undefined } : { from });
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
          onChange={(date) => change({ to: asDay(date) })}
          today={today}
          disableFuture
        />
      </div>
    </Card>
  );
}

/** How many of the panel's filters are on, so a closed panel still says so. */
const panelCount = (filters: TransactionFilters) =>
  [filters.categoryId, filters.from, filters.to].filter((value) => value !== undefined).length;

interface TransactionFiltersBarProps {
  state: FilterState;
  today: Date;
}

/**
 * Search, filters and Clear above the list (UI.md 3.3, FR-5.10). Every value lives in the URL, so
 * a refresh or a shared link keeps it (DESIGN 8.3).
 */
export function TransactionFiltersBar({ state, today }: TransactionFiltersBarProps) {
  const count = panelCount(state.filters);
  const [open, setOpen] = useState(count > 0);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchField state={state} />
        <Button
          type="button"
          variant="secondary"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          <SlidersHorizontal className="icon-content" aria-hidden />
          {count === 0 ? "Filters" : `Filters (${count})`}
        </Button>
        {state.active && (
          <Button type="button" variant="ghost" onClick={state.clear}>
            Clear
          </Button>
        )}
      </div>
      {open && <FilterPanel state={state} today={today} />}
    </div>
  );
}
