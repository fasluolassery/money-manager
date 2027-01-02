import type * as React from "react";
import {
  FieldChrome,
  fieldAriaProps,
  ROW_INPUT_CLASS,
  useFieldIds,
} from "@/components/field-chrome.js";
import { Input } from "@/components/ui/input.js";
import { Textarea } from "@/components/ui/textarea.js";
import { cn } from "@/lib/utils.js";

type Shared = {
  label: string;
  /** Keeps the label for screen readers only, where the placeholder says what goes in. */
  hideLabel?: boolean;
  /** One line of a card, instead of a box under its label. */
  row?: boolean;
  error?: string;
  maxLength?: number;
  id?: string;
  value?: string | number | readonly string[];
  className?: string;
};

export type LabeledInputProps = Shared &
  Omit<React.InputHTMLAttributes<HTMLInputElement>, keyof Shared> & { control?: "input" };

export type LabeledTextareaProps = Shared &
  Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, keyof Shared> & {
    control: "textarea";
  };

/** Shared label / error / counter chrome for TextField and TextArea (UI.md 5.3). */
export function LabeledText(props: LabeledInputProps | LabeledTextareaProps) {
  const {
    label,
    hideLabel,
    row,
    error,
    maxLength,
    id,
    value,
    className,
    control = "input",
    ...rest
  } = props;
  const { fieldId } = useFieldIds(id);
  const length = typeof value === "string" ? value.length : 0;
  const aria = fieldAriaProps(fieldId, error, maxLength);

  return (
    <FieldChrome
      label={label}
      hideLabel={hideLabel}
      row={row}
      fieldId={fieldId}
      error={error}
      maxLength={maxLength}
      length={length}
      className={className}
    >
      {control === "textarea" ? (
        <Textarea
          className={cn(row && cn(ROW_INPUT_CLASS, "field-sizing-content min-h-0 py-4"))}
          rows={row ? 1 : undefined}
          id={fieldId}
          value={value}
          maxLength={maxLength}
          {...aria}
          {...(rest as React.TextareaHTMLAttributes<HTMLTextAreaElement>)}
        />
      ) : (
        <Input
          className={cn(row && ROW_INPUT_CLASS)}
          id={fieldId}
          value={value}
          maxLength={maxLength}
          {...aria}
          {...(rest as React.InputHTMLAttributes<HTMLInputElement>)}
        />
      )}
    </FieldChrome>
  );
}
