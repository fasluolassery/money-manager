import { TEXT_LIMITS, type TransactionResponse, type TransactionType } from "@money-manager/shared";
import { ChevronDown } from "lucide-react";
import * as React from "react";
import { Controller } from "react-hook-form";
import { CategoryPicker } from "@/components/CategoryPicker.js";
import { DateField } from "@/components/DateField.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { SheetSubmit } from "@/components/SheetSubmit.js";
import { TextArea } from "@/components/TextArea.js";
import { Button } from "@/components/ui/button.js";
import { useCategories } from "@/features/categories/api.js";
import { useRecentTransactions } from "../api.js";
import { orderCategoriesForAdd } from "../category-order.js";
import { useAddTransactionForm } from "../use-add-transaction-form.js";
import { PayeeField } from "./PayeeField.js";

const TYPE_OPTIONS = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
];

/** The selected type's categories, most recently used first (FR-4.8). */
function useCategoryTiles(type: TransactionType) {
  const categories = useCategories();
  const recent = useRecentTransactions();
  return React.useMemo(
    () => orderCategoriesForAdd(categories.data ?? [], type, recent.data?.items ?? []),
    [categories.data, type, recent.data],
  );
}

function MoreToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <Button
      type="button"
      variant="ghost"
      aria-expanded={open}
      onClick={onToggle}
      className="justify-between"
    >
      More: payee, note, date
      <ChevronDown aria-hidden className={open ? "icon-content rotate-180" : "icon-content"} />
    </Button>
  );
}

type AddForm = ReturnType<typeof useAddTransactionForm>["form"];

/** Payee, note and date, behind More; most saves never open it (UI.md 2.1). */
function MoreFields({ form, today, disabled }: { form: AddForm; today: Date; disabled: boolean }) {
  const { control, formState } = form;
  const { errors } = formState;
  return (
    <div className="flex flex-col gap-4">
      <Controller
        control={control}
        name="payee"
        render={({ field }) => (
          <PayeeField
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
            maxLength={TEXT_LIMITS.note}
            value={field.value}
            onChange={field.onChange}
            error={errors.note?.message}
            disabled={disabled}
          />
        )}
      />
      <Controller
        control={control}
        name="date"
        render={({ field }) => (
          <DateField
            label="Date"
            value={field.value}
            onChange={field.onChange}
            today={today}
            disableFuture
            error={errors.date?.message}
            disabled={disabled}
          />
        )}
      />
    </div>
  );
}

interface AddTransactionFormProps {
  onSaved: () => void;
  /** A manual transaction to edit, prefilled, with Delete (UI.md 2.2). */
  transaction?: TransactionResponse;
  /** Delete in the edit sheet; only shown when editing. */
  onDelete?: () => void;
}

/**
 * The Add sheet's content (UI.md 3.2): type, a big focused amount, recent-first category tiles,
 * More for payee, note and date, and Save. Amount, one tile and Save is enough (FR-4.9). With a
 * `transaction`, it's the edit sheet: prefilled, with Delete. Switching the type clears the
 * category, so one of the new type must be picked (FR-4.4).
 */
export function AddTransactionForm({ onSaved, transaction, onDelete }: AddTransactionFormProps) {
  const { form, today, submit, changeType, missing, isSaving } = useAddTransactionForm({
    onSaved,
    transaction,
  });
  const { control, formState, watch } = form;
  const { errors } = formState;
  const editing = transaction !== undefined;
  const [moreOpen, setMoreOpen] = React.useState(editing);
  const type = watch("type");
  const tiles = useCategoryTiles(type);

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 pb-2">
      <SegmentedControl
        label="Type"
        options={TYPE_OPTIONS}
        value={type}
        onChange={(value) => changeType(value as TransactionType)}
        disabled={isSaving}
      />
      <Controller
        control={control}
        name="amount"
        render={({ field }) => (
          <MoneyInput
            label="Amount"
            size="xl"
            autoFocus={!editing}
            value={field.value}
            onChange={field.onChange}
            error={errors.amount?.message}
            disabled={isSaving}
          />
        )}
      />
      <Controller
        control={control}
        name="categoryId"
        render={({ field }) => (
          <CategoryPicker
            label="Category"
            categories={tiles}
            value={field.value}
            onChange={field.onChange}
            error={errors.categoryId?.message}
          />
        )}
      />
      <MoreToggle open={moreOpen} onToggle={() => setMoreOpen((open) => !open)} />
      {moreOpen && <MoreFields form={form} today={today} disabled={isSaving} />}
      <SheetSubmit busy={isSaving} disabled={missing !== ""} hint={missing}>
        Save
      </SheetSubmit>
      {editing && onDelete !== undefined && (
        <Button type="button" variant="danger-ghost" onClick={onDelete} disabled={isSaving}>
          Delete
        </Button>
      )}
    </form>
  );
}
