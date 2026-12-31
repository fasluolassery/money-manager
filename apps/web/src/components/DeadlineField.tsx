import { CalendarIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button.js";
import { Calendar } from "@/components/ui/calendar.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.js";

export interface DeadlineFieldProps {
  label: string;
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  /** Today in the user's timezone (Spec Rule 9). */
  today: Date;
  /** The first day that can be picked; today unless given. */
  earliest?: Date;
  /** How the chosen date reads, e.g. "31 Dec 2026". */
  formatDate: (date: Date) => string;
  error?: string;
  disabled?: boolean;
}

/**
 * An optional date from today or `earliest` on, such as a goal's deadline (FR-6.1, FR-9.4), with
 * Clear to remove it. Unlike `DateField` it has no Today and Yesterday chips, which suit past dates.
 */
export function DeadlineField(props: DeadlineFieldProps) {
  const { label, value, onChange, today, earliest = today, formatDate, error, disabled } = props;
  const errorId = `${React.useId()}-error`;
  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
      <legend className="float-left mb-1.5 w-full text-label font-medium leading-none text-text">
        {label}
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant={value ? "secondary" : "ghost"}
              disabled={disabled}
              aria-haspopup="dialog"
              aria-describedby={error ? errorId : undefined}
            >
              <CalendarIcon className="mr-1 h-4 w-4" aria-hidden />
              {value ? formatDate(value) : "Optional"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              today={today}
              selected={value}
              onSelect={onChange}
              disabled={{ before: earliest }}
              defaultMonth={value ?? earliest}
            />
          </PopoverContent>
        </Popover>
        {value && (
          <Button
            type="button"
            variant="ghost"
            disabled={disabled}
            onClick={() => onChange(undefined)}
          >
            Clear
          </Button>
        )}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-caption text-alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
