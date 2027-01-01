import { TRANSACTION_SEARCH_MAX, type TransactionFilters } from "@money-manager/shared";
import { SlidersHorizontal } from "lucide-react";
import { lazy, Suspense, useEffect, useState } from "react";
import { TextField } from "@/components/TextField.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useDebouncedValue } from "@/lib/use-debounced-value.js";
import type { FilterState } from "../use-transaction-filters.js";

// Lazy, so the calendar doesn't hold up the list (DESIGN 8.10, 12).
const TransactionFilterPanel = lazy(async () => ({
  default: (await import("./TransactionFilterPanel.js")).TransactionFilterPanel,
}));

const SEARCH_DELAY_MS = 300;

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
      {open && (
        <Suspense fallback={<Skeleton className="h-64 w-full" aria-label="Loading" />}>
          <TransactionFilterPanel state={state} today={today} />
        </Suspense>
      )}
    </div>
  );
}
