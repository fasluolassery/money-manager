import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { FIELD_ROW_CLASS } from "@/components/field-chrome.js";
import { GROUP_ROW_PRESSABLE_CLASS } from "@/components/GroupCard.js";
import { Button } from "@/components/ui/button.js";
import { Calendar } from "@/components/ui/calendar.js";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover.js";
import { cn } from "@/lib/utils.js";

interface DateRowProps {
  label: string;
  value: Date | undefined;
  /** How the date reads, such as "Today" or "10 Nov 2026". */
  text: string;
  onChange: (date: Date | undefined) => void;
  /** Today in the user's timezone; later days can't be picked. */
  today: Date;
  /** Offers to remove the date, such as "Any date". */
  clearLabel?: string;
  error?: string;
  disabled?: boolean;
}

/** A date as one line of a card; pressing it opens a calendar (UI.md 5.3). */
export function DateRow(props: DateRowProps) {
  const { label, value, text, onChange, today, clearLabel, error, disabled } = props;
  const [open, setOpen] = useState(false);
  const choose = (date: Date | undefined) => {
    onChange(date);
    setOpen(false);
  };
  return (
    <div>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            className={cn(FIELD_ROW_CLASS, GROUP_ROW_PRESSABLE_CLASS)}
          >
            <span className="text-label text-text-muted">{label}</span>{" "}
            <span className="min-w-0 grow text-right text-body text-text">{text}</span>
            <ChevronRight aria-hidden className="icon-content shrink-0 text-text-muted" />
          </button>
        </PopoverTrigger>
        <PopoverContent className="flex w-auto flex-col p-0" align="end">
          <Calendar
            mode="single"
            today={today}
            selected={value}
            // Pressing the chosen day again keeps it.
            onSelect={(date) => choose(date ?? value)}
            disabled={{ after: today }}
            defaultMonth={value ?? today}
          />
          {clearLabel !== undefined && value !== undefined && (
            <Button
              type="button"
              variant="ghost"
              className="mx-3 mb-3"
              onClick={() => choose(undefined)}
            >
              {clearLabel}
            </Button>
          )}
        </PopoverContent>
      </Popover>
      {error !== undefined && (
        <p role="alert" className="px-4 pb-3 text-caption text-alert">
          {error}
        </p>
      )}
    </div>
  );
}
