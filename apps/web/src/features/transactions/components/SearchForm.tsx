import {
  type CalendarDate,
  type CategoryResponse,
  formatListDate,
  fromLocalDate,
  TRANSACTION_SEARCH_MAX,
  type TransactionFilters,
  toLocalDate,
} from "@money-manager/shared";
import { useState } from "react";
import { DateRow } from "@/components/DateRow.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { SheetActions } from "@/components/SheetSubmit.js";
import { TextField } from "@/components/TextField.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { useCategories } from "@/features/categories/api.js";
import { cn } from "@/lib/utils.js";
import type { FilterState } from "../use-transaction-filters.js";

const ANY_DATE = "Any date";
const CARD_CLASS = "overflow-hidden md:border md:border-border";

interface CategoryChipsProps {
  value: string | undefined;
  onChange: (id: string | undefined) => void;
}

function CategoryChip({ category, ...chip }: { category: CategoryResponse } & CategoryChipsProps) {
  const selected = chip.value === category.id;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={() => chip.onChange(selected ? undefined : category.id)}
      className={cn(
        "flex min-h-11 max-w-full items-center gap-2 rounded-full border py-0.5 pr-4 pl-1.5 text-label text-text",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        selected ? "border-primary bg-primary-soft" : "border-transparent bg-surface-muted",
      )}
    >
      <IconTile icon={category.icon} colour={category.colour} />
      <span className="truncate">{category.name}</span>
    </button>
  );
}

/** One category at a time; pressing the chosen one again takes it off. */
function CategoryChips(props: CategoryChipsProps) {
  const { data: categories = [] } = useCategories();
  return (
    <Card className={cn(CARD_CLASS, "p-4")}>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-3 text-label text-text">Category</legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => (
            <CategoryChip key={category.id} category={category} {...props} />
          ))}
        </div>
      </fieldset>
    </Card>
  );
}

interface DatesProps {
  from: CalendarDate | undefined;
  to: CalendarDate | undefined;
  today: CalendarDate;
  onChange: (dates: { from?: CalendarDate | undefined; to?: CalendarDate | undefined }) => void;
}

/** An end before the start can't be: the newer pick stays and the other goes (FR-5.10). */
function Dates({ from, to, today, onChange }: DatesProps) {
  const row = (
    label: string,
    day: CalendarDate | undefined,
    pick: (day?: CalendarDate) => void,
  ) => (
    <DateRow
      label={label}
      value={day === undefined ? undefined : toLocalDate(day)}
      text={day === undefined ? ANY_DATE : formatListDate(day)}
      onChange={(date) => pick(date === undefined ? undefined : fromLocalDate(date))}
      today={toLocalDate(today)}
      clearLabel={ANY_DATE}
    />
  );
  return (
    <Card className={cn(CARD_CLASS, "divide-y divide-border")}>
      {row("From", from, (day) =>
        onChange(day && to && to < day ? { from: day, to: undefined } : { from: day }),
      )}
      {row("To", to, (day) =>
        onChange(day && from && from > day ? { from: undefined, to: day } : { to: day }),
      )}
    </Card>
  );
}

interface SearchFormProps {
  state: FilterState;
  today: CalendarDate;
  onDone: () => void;
}

/**
 * Search, category and dates (UI.md 3.3, FR-5.10). Nothing changes behind it until Show expenses,
 * which puts them all in the URL.
 */
export function SearchForm({ state, today, onDone }: SearchFormProps) {
  const [draft, setDraft] = useState<TransactionFilters>(state.filters);
  const change = (changes: Partial<Record<keyof TransactionFilters, string | undefined>>) =>
    setDraft((current) => ({ ...current, ...changes }) as TransactionFilters);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const { q, categoryId, from, to } = draft;
        state.change({ q: q?.trim(), categoryId, from, to });
        onDone();
      }}
      className="flex flex-col gap-4"
    >
      <Card className={CARD_CLASS}>
        <TextField
          row
          label="Search"
          placeholder="Note or paid to"
          type="search"
          enterKeyHint="search"
          value={draft.q ?? ""}
          // Cut here, not with `maxLength`, which also keeps space for a character counter.
          onChange={(event) => change({ q: event.target.value.slice(0, TRANSACTION_SEARCH_MAX) })}
        />
      </Card>
      <CategoryChips value={draft.categoryId} onChange={(categoryId) => change({ categoryId })} />
      <Dates from={draft.from} to={draft.to} today={today} onChange={change} />
      <SheetActions>
        <div className="flex gap-3">
          <Button type="button" variant="secondary" size="lg" onClick={() => setDraft({})}>
            Clear
          </Button>
          <Button type="submit" size="lg" className="grow">
            Show expenses
          </Button>
        </div>
      </SheetActions>
    </form>
  );
}
