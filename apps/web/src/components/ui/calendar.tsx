import { ChevronLeft, ChevronRight } from "lucide-react";
import type * as React from "react";
import { DayPicker } from "react-day-picker";
import { cn } from "@/lib/utils.js";

export type CalendarProps = React.ComponentProps<typeof DayPicker>;

function CalendarChevron({ orientation }: { orientation?: string }) {
  return orientation === "left" ? (
    <ChevronLeft className="h-4 w-4" aria-hidden />
  ) : (
    <ChevronRight className="h-4 w-4" aria-hidden />
  );
}

function Calendar({ className, classNames, showOutsideDays = true, ...props }: CalendarProps) {
  return (
    <DayPicker
      showOutsideDays={showOutsideDays}
      // Seven 44px days just fit the smallest phones.
      className={cn("p-3 max-[21.5rem]:px-1", className)}
      classNames={{
        months: "relative flex flex-col sm:flex-row gap-4",
        month: "relative flex flex-col gap-2",
        month_caption: "flex h-11 items-center justify-center",
        caption_label: "text-label font-medium text-text",
        nav: "absolute inset-x-0 top-0 z-10 flex justify-between",
        button_previous: cn(
          "h-11 w-11 bg-transparent p-0 text-text-muted hover:text-text aria-disabled:opacity-50",
          "inline-flex items-center justify-center rounded-md hover:bg-surface-muted",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        ),
        button_next: cn(
          "h-11 w-11 bg-transparent p-0 text-text-muted hover:text-text aria-disabled:opacity-50",
          "inline-flex items-center justify-center rounded-md hover:bg-surface-muted",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        ),
        month_grid: "w-full border-collapse",
        weekdays: "flex",
        weekday: "text-text-muted rounded-md w-11 font-normal text-caption",
        week: "flex w-full",
        day: "relative p-0 text-center text-label",
        day_button: cn(
          "h-11 w-11 p-0 font-normal inline-flex items-center justify-center rounded-md text-text",
          "hover:bg-primary-soft hover:text-text",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-1",
          "aria-selected:opacity-100",
        ),
        selected:
          "[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary [&>button]:hover:text-primary-foreground",
        // The chosen day keeps its own background, or its text would vanish.
        today: "[&>button]:font-semibold [&:not([data-selected])>button]:bg-surface-muted",
        outside:
          "[&:not([data-selected])>button]:text-text-muted [&:not([data-selected])>button]:opacity-50",
        disabled: "[&>button]:text-text-muted [&>button]:opacity-50 [&>button]:pointer-events-none",
        range_middle: "[&>button]:bg-primary-soft [&>button]:text-text [&>button]:rounded-none",
        hidden: "invisible",
        ...classNames,
      }}
      components={{ Chevron: CalendarChevron }}
      {...props}
    />
  );
}
Calendar.displayName = "Calendar";

export { Calendar };
