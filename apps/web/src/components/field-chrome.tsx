import * as React from "react";
import { Label } from "@/components/ui/label.js";
import { cn } from "@/lib/utils.js";

/** Stable ids for a labelled field, its error, and its character counter. */
export function useFieldIds(id?: string) {
  const generatedId = React.useId();
  const fieldId = id ?? generatedId;
  return {
    fieldId,
    errorId: `${fieldId}-error`,
    counterId: `${fieldId}-counter`,
  };
}

/** `aria-invalid` / `aria-describedby` shared by TextField and TextArea. */
export function fieldAriaProps(
  fieldId: string,
  error: string | undefined,
  maxLength: number | undefined,
) {
  const describedBy = [
    error ? `${fieldId}-error` : "",
    maxLength !== undefined ? `${fieldId}-counter` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": describedBy || undefined,
  };
}

/** A field as one line of a card: the label on the left, what it holds on the right (UI.md 5.3). */
export const FIELD_ROW_CLASS = "flex min-h-14 w-full items-center gap-4 px-4 text-left";

/** An input without its own box, in a `FIELD_ROW_CLASS` line. */
export const ROW_INPUT_CLASS =
  "min-w-0 grow border-0 bg-transparent px-0 text-right focus-visible:ring-0";

interface FieldChromeProps {
  label: string;
  hideLabel?: boolean;
  /** One line of a card, instead of the label above. */
  row?: boolean;
  fieldId: string;
  error?: string;
  maxLength?: number;
  length?: number;
  className?: string;
  children: React.ReactNode;
}

/** Label + control slot + error / near-limit counter (UI.md 5.3). */
export function FieldChrome({
  label,
  hideLabel,
  row = false,
  fieldId,
  error,
  maxLength,
  length = 0,
  className,
  children,
}: FieldChromeProps) {
  const nearLimit = maxLength !== undefined && length >= maxLength * 0.9;

  return (
    <div
      className={cn(
        "flex flex-col",
        row
          ? "first:rounded-t-[var(--radius-lg)] last:rounded-b-[var(--radius-lg)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-primary"
          : "gap-1.5",
        className,
      )}
    >
      <div className={row ? FIELD_ROW_CLASS : "contents"}>
        <Label
          htmlFor={fieldId}
          className={cn(hideLabel && "sr-only", row && "shrink-0 text-text-muted")}
        >
          {label}
        </Label>
        {children}
      </div>
      {(error || maxLength !== undefined) && (
        <div
          className={cn(
            "flex items-start justify-between gap-2",
            row && (error || nearLimit ? "px-4 pb-3" : "sr-only"),
          )}
        >
          {error ? (
            <p id={`${fieldId}-error`} role="alert" className="text-caption text-alert">
              {error}
            </p>
          ) : null}
          {maxLength !== undefined ? (
            <p
              id={`${fieldId}-counter`}
              className={cn(
                "ml-auto text-caption",
                nearLimit ? "text-alert" : "text-text-muted",
                !nearLimit && !error && "invisible",
              )}
              aria-live="polite"
            >
              {length}/{maxLength}
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
