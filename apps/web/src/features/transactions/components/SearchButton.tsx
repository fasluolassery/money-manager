import type { CalendarDate } from "@money-manager/shared";
import { Search } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import type { FilterState } from "../use-transaction-filters.js";

// Lazy, so the calendar doesn't hold up the list (DESIGN 8.10, 12).
const SearchForm = lazy(async () => ({
  default: (await import("./SearchForm.js")).SearchForm,
}));

/** Opens Search and filter, and says how many filters are on (UI.md 3.3, FR-5.10). */
export function SearchButton({ state, today }: { state: FilterState; today: CalendarDate }) {
  const [open, setOpen] = useState(false);
  const count = Object.keys(state.filters).length;
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="max-md:h-12 max-md:min-w-0 max-md:grow"
        onClick={() => setOpen(true)}
      >
        <Search aria-hidden className="icon-content shrink-0" />
        <span className="truncate">
          {count === 0 ? "Search or filter" : `Search or filter (${count})`}
        </span>
      </Button>
      <ResponsiveDrawer open={open} onOpenChange={setOpen} title="Search and filter">
        <Suspense fallback={<Skeleton className="h-96 w-full" aria-label="Loading" />}>
          <SearchForm state={state} today={today} onDone={() => setOpen(false)} />
        </Suspense>
      </ResponsiveDrawer>
    </>
  );
}
