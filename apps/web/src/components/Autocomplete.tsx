import { Check } from "lucide-react";
import * as React from "react";
import { FieldChrome, ROW_INPUT_CLASS, useFieldIds } from "@/components/field-chrome.js";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandList,
} from "@/components/ui/command.js";
import { Input } from "@/components/ui/input.js";
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover.js";
import { cn } from "@/lib/utils.js";

export interface AutocompleteOption {
  value: string;
  label: string;
}

export interface AutocompleteProps {
  label: string;
  options: AutocompleteOption[];
  /** Free-text value; suggestions fill this, but any typed string is allowed (FR-4.13). */
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  emptyText?: string;
  error?: string;
  disabled?: boolean;
  id?: string;
  maxLength?: number;
  /** Keep the list closed while nothing matches, instead of showing `emptyText`. */
  hideWhenEmpty?: boolean;
  /** One line of a card, instead of a box under its label. */
  row?: boolean;
}

function filterOptions(options: AutocompleteOption[], value: string) {
  const query = value.trim().toLowerCase();
  return options.filter(
    (o) => o.label.toLowerCase().includes(query) || o.value.toLowerCase().includes(query),
  );
}

function SuggestionList({
  options,
  value,
  emptyText,
  onSelect,
}: {
  options: AutocompleteOption[];
  value: string;
  emptyText: string;
  onSelect: (option: AutocompleteOption) => void;
}) {
  return (
    <Command shouldFilter={false}>
      <CommandList>
        <CommandEmpty>{emptyText}</CommandEmpty>
        <CommandGroup>
          {options.map((option) => {
            const selected = value === option.label || value === option.value;
            return (
              <CommandItem
                key={option.value}
                value={option.label}
                onSelect={() => onSelect(option)}
              >
                <Check
                  className={cn("mr-2 h-4 w-4", selected ? "opacity-100" : "opacity-0")}
                  aria-hidden
                />
                {option.label}
              </CommandItem>
            );
          })}
        </CommandGroup>
      </CommandList>
    </Command>
  );
}

function FreeTextInput({
  ref,
  className,
  fieldId,
  listId,
  errorId,
  open,
  value,
  placeholder,
  error,
  disabled,
  maxLength,
  onChange,
  onOpen,
  onEscape,
}: {
  /** The popover is placed against this element; without it the list has no position. */
  ref?: React.Ref<HTMLInputElement>;
  className?: string;
  fieldId: string;
  listId: string;
  errorId: string;
  open: boolean;
  value: string;
  placeholder: string;
  error?: string;
  disabled?: boolean;
  maxLength?: number;
  onChange: (value: string) => void;
  onOpen: () => void;
  onEscape: () => void;
}) {
  return (
    <Input
      ref={ref}
      className={className}
      id={fieldId}
      role="combobox"
      aria-expanded={open}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-invalid={error ? true : undefined}
      aria-describedby={error ? errorId : undefined}
      disabled={disabled}
      maxLength={maxLength}
      value={value}
      placeholder={placeholder}
      autoComplete="off"
      onChange={(e) => {
        onChange(e.target.value);
        onOpen();
      }}
      onFocus={() => {
        // A filled field already has its answer; the list would only cover the next one.
        if (!disabled && value === "") onOpen();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onEscape();
      }}
    />
  );
}

export function Autocomplete({
  label,
  options,
  value,
  onChange,
  placeholder = "Search…",
  emptyText = "No results.",
  error,
  disabled,
  id,
  maxLength,
  hideWhenEmpty = false,
  row = false,
}: AutocompleteProps) {
  const { fieldId, errorId } = useFieldIds(id);
  const listId = `${fieldId}-list`;
  const [open, setOpen] = React.useState(false);
  const matches = filterOptions(options, value);
  const showList = open && !(hideWhenEmpty && matches.length === 0);

  return (
    <FieldChrome label={label} row={row} fieldId={fieldId} error={error}>
      <Popover open={showList} onOpenChange={setOpen}>
        <PopoverAnchor asChild>
          <FreeTextInput
            className={cn(row && ROW_INPUT_CLASS)}
            fieldId={fieldId}
            listId={listId}
            errorId={errorId}
            open={showList}
            value={value}
            placeholder={placeholder}
            error={error}
            disabled={disabled}
            maxLength={maxLength}
            onChange={onChange}
            onOpen={() => setOpen(true)}
            onEscape={() => setOpen(false)}
          />
        </PopoverAnchor>
        <PopoverContent
          id={listId}
          role="listbox"
          align="start"
          className="w-[var(--radix-popover-trigger-width)] p-0"
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <SuggestionList
            options={matches}
            value={value}
            emptyText={emptyText}
            onSelect={(option) => {
              onChange(option.label);
              setOpen(false);
            }}
          />
        </PopoverContent>
      </Popover>
    </FieldChrome>
  );
}
