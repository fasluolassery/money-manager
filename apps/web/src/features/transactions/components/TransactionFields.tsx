import { TEXT_LIMITS, type TransactionType } from "@money-manager/shared";
import { Controller } from "react-hook-form";
import { DateField } from "@/components/DateField.js";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { TextArea } from "@/components/TextArea.js";
import type { useAddTransactionForm } from "../use-add-transaction-form.js";
import { PayeeField } from "./PayeeField.js";

export type TransactionForm = ReturnType<typeof useAddTransactionForm>["form"];

const TYPE_OPTIONS = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
];

interface TypeFieldProps {
  value: TransactionType;
  onChange: (type: TransactionType) => void;
  disabled: boolean;
  hideLabel?: boolean;
  className?: string;
}

/** Expense or Income (FR-4.2). */
export function TypeField({ onChange, ...props }: TypeFieldProps) {
  return (
    <SegmentedControl
      label="Type"
      options={TYPE_OPTIONS}
      onChange={(value) => onChange(value as TransactionType)}
      {...props}
    />
  );
}

interface FieldsProps {
  form: TransactionForm;
  disabled: boolean;
}

interface PayeeAndNoteProps extends FieldsProps {
  payeeLabel: string;
  /** As lines of a card. */
  rows?: boolean;
}

/** Who was paid, with suggestions (FR-4.13), and a note. */
export function PayeeAndNote({ form, disabled, payeeLabel, rows }: PayeeAndNoteProps) {
  const { control, formState } = form;
  const { errors } = formState;
  return (
    <>
      <Controller
        control={control}
        name="payee"
        render={({ field }) => (
          <PayeeField
            label={payeeLabel}
            row={rows}
            value={field.value}
            onChange={field.onChange}
            error={errors.payee?.message}
            disabled={disabled}
          />
        )}
      />
      <Controller
        control={control}
        name="note"
        render={({ field }) => (
          <TextArea
            label="Note"
            row={rows}
            placeholder={rows ? "Add a note" : undefined}
            maxLength={TEXT_LIMITS.note}
            value={field.value}
            onChange={field.onChange}
            error={errors.note?.message}
            disabled={disabled}
          />
        )}
      />
    </>
  );
}

/** The day it happened, never in the future (FR-4.11). */
export function TransactionDate({ form, disabled, today }: FieldsProps & { today: Date }) {
  return (
    <Controller
      control={form.control}
      name="date"
      render={({ field }) => (
        <DateField
          label="Date"
          value={field.value}
          onChange={field.onChange}
          today={today}
          disableFuture
          error={form.formState.errors.date?.message}
          disabled={disabled}
        />
      )}
    />
  );
}
