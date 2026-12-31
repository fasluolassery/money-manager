import { format, subDays } from "date-fns";
import { CalendarIcon } from "lucide-react";
import * as React from "react";
import { Button } from "@/components/ui/button.js";
import { Calendar } from "@/components/ui/calendar.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.js";

export interface DateFieldProps {
  label: string;
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  disableFuture?: boolean;
  error?: string;
  disabled?: boolean;
  id?: string;
  today?: Date;
}

export function DateField({
  label,
  value,
  onChange,
  disableFuture = false,
  error,
  disabled,
  id,
  today: todayProp,
}: DateFieldProps) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;

  const today = React.useMemo(() => {
    const d = todayProp !== undefined ? new Date(todayProp) : new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, [todayProp]);
  const yesterday = subDays(today, 1);

  const isToday =
    value !== undefined && format(value, "yyyy-MM-dd") === format(today, "yyyy-MM-dd");
  // A date that may lie ahead, such as a due date, has no Yesterday chip.
  const isYesterday =
    disableFuture &&
    value !== undefined &&
    format(value, "yyyy-MM-dd") === format(yesterday, "yyyy-MM-dd");

  return (
    <fieldset className="flex flex-col gap-1.5 border-0 p-0 m-0 min-w-0">
      <legend className="text-label font-medium text-text leading-none float-left w-full mb-1.5">
        {label}
      </legend>
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          type="button"
          variant={isToday ? "secondary" : "ghost"}
          size="sm"
          disabled={disabled}
          onClick={() => onChange(today)}
          aria-pressed={isToday}
        >
          Today
        </Button>
        {disableFuture && (
          <Button
            type="button"
            variant={isYesterday ? "secondary" : "ghost"}
            size="sm"
            disabled={disabled}
            onClick={() => onChange(yesterday)}
            aria-pressed={isYesterday}
          >
            Yesterday
          </Button>
        )}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant={!isToday && !isYesterday && value ? "secondary" : "ghost"}
              size="sm"
              disabled={disabled}
              aria-haspopup="dialog"
              aria-expanded={undefined}
            >
              <CalendarIcon className="h-4 w-4 mr-1" aria-hidden />
              {!isToday && !isYesterday && value ? format(value, "dd/MM/yyyy") : "Pick a date"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              today={today}
              selected={value}
              onSelect={onChange}
              disabled={disableFuture ? { after: today } : undefined}
              defaultMonth={value ?? today}
            />
          </PopoverContent>
        </Popover>
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-caption text-alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
