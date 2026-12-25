import { addMonths, type Month } from "@money-manager/shared";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button.js";

const LONG = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });

/** "November 2026". */
export function monthLabel(month: Month): string {
  return LONG.format(new Date(`${month}-01T00:00:00Z`));
}

interface MonthPickerProps {
  month: Month;
  firstMonth: Month;
  lastMonth: Month;
  onChange: (month: Month) => void;
}

/** ‹ November 2026 ›, stopping at the first month with data and at this month (FR-5.13). */
export function MonthPicker({ month, firstMonth, lastMonth, onChange }: MonthPickerProps) {
  return (
    <div className="flex min-w-0 max-w-full items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Previous month"
        disabled={month <= firstMonth}
        onClick={() => onChange(addMonths(month, -1))}
      >
        <ChevronLeft aria-hidden className="icon-content" />
      </Button>
      <span className="w-36 min-w-0 shrink text-center text-label text-text" aria-live="polite">
        {monthLabel(month)}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Next month"
        disabled={month >= lastMonth}
        onClick={() => onChange(addMonths(month, 1))}
      >
        <ChevronRight aria-hidden className="icon-content" />
      </Button>
    </div>
  );
}
