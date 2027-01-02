import type { TransactionResponse } from "@money-manager/shared";
import { ChevronDown } from "lucide-react";
import * as React from "react";
import { Controller } from "react-hook-form";
import { CategoryPicker } from "@/components/CategoryPicker.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { SheetSubmit } from "@/components/SheetSubmit.js";
import { Button } from "@/components/ui/button.js";
import { useAddTransactionForm } from "../use-add-transaction-form.js";
import { useCategoryOrder } from "../use-category-order.js";
import { PayeeAndNote, TransactionDate, TypeField } from "./TransactionFields.js";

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

interface AddTransactionFormProps {
  onSaved: () => void;
  transaction: TransactionResponse;
  onDelete: () => void;
}

/**
 * The edit sheet's form (UI.md 2.2): a manual transaction's type, amount, category, payee, note
 * and date, prefilled, with Delete. Switching the type clears the category, so one of the new
 * type must be picked (FR-4.4).
 */
export function AddTransactionForm({ onSaved, transaction, onDelete }: AddTransactionFormProps) {
  const { form, today, submitEdit, changeType, missing, isSaving } = useAddTransactionForm({
    onSaved,
    transaction,
  });
  const { control, formState, watch } = form;
  const { errors } = formState;
  const [moreOpen, setMoreOpen] = React.useState(true);
  const type = watch("type");
  const { ordered } = useCategoryOrder(type);

  return (
    <form onSubmit={submitEdit} noValidate className="flex flex-col gap-5">
      <TypeField value={type} onChange={changeType} disabled={isSaving} />
      <Controller
        control={control}
        name="amount"
        render={({ field }) => (
          <MoneyInput
            label="Amount"
            size="xl"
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
            categories={ordered}
            value={field.value}
            onChange={field.onChange}
            error={errors.categoryId?.message}
          />
        )}
      />
      <MoreToggle open={moreOpen} onToggle={() => setMoreOpen((open) => !open)} />
      {moreOpen && (
        <>
          <PayeeAndNote form={form} disabled={isSaving} payeeLabel="Payee" />
          <TransactionDate form={form} today={today} disabled={isSaving} />
        </>
      )}
      <SheetSubmit
        busy={isSaving}
        disabled={missing !== ""}
        hint={missing}
        remove={{ label: "Delete", onClick: onDelete }}
      >
        Save
      </SheetSubmit>
    </form>
  );
}
