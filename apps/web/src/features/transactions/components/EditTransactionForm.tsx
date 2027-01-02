import {
  addDays,
  fromLocalDate,
  type TransactionResponse,
  type TransactionType,
} from "@money-manager/shared";
import { formatRupees } from "@money-manager/shared/money";
import { ChevronDown } from "lucide-react";
import { type RefObject, useRef, useState } from "react";
import { Controller } from "react-hook-form";
import { AmountKeypad } from "@/components/AmountKeypad.js";
import { CategoryPicker } from "@/components/CategoryPicker.js";
import { DateRow } from "@/components/DateRow.js";
import { FIELD_ROW_CLASS } from "@/components/field-chrome.js";
import { GROUP_ROW_PRESSABLE_CLASS } from "@/components/GroupCard.js";
import { MoneyInput, type MoneyInputHandle } from "@/components/MoneyInput.js";
import { SheetActions } from "@/components/SheetSubmit.js";
import { Button } from "@/components/ui/button.js";
import { Card } from "@/components/ui/card.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { cn } from "@/lib/utils.js";
import { dayLabel } from "../group-by-day.js";
import { payeeLabel } from "../payee-label.js";
import { useAddTransactionForm } from "../use-add-transaction-form.js";
import { useCategoryOrder } from "../use-category-order.js";
import { PayeeAndNote, type TransactionForm, TypeField } from "./TransactionFields.js";

type Edit = ReturnType<typeof useAddTransactionForm>;

/** The category as a line; pressing it shows the others. Open while one is missing (FR-4.4). */
function CategoryRow({ form, type }: { form: TransactionForm; type: TransactionType }) {
  const [open, setOpen] = useState(false);
  const { ordered } = useCategoryOrder(type);
  const chosen = form.watch("categoryId");
  const error = form.formState.errors.categoryId?.message;
  const shown = open || chosen === null || error !== undefined;
  const name = ordered.find(({ id }) => (id as string) === chosen)?.name ?? "";
  return (
    <div>
      <button
        type="button"
        aria-expanded={shown}
        onClick={() => setOpen(!shown)}
        className={cn(FIELD_ROW_CLASS, GROUP_ROW_PRESSABLE_CLASS)}
      >
        <span className="text-label text-text-muted">Category</span>{" "}
        <span className="min-w-0 grow text-right text-body text-text">{name}</span>
        <ChevronDown
          aria-hidden
          className={cn("icon-content shrink-0 text-text-muted", shown && "rotate-180")}
        />
      </button>
      {shown && (
        <div className="px-4 pt-3 pb-4">
          <CategoryPicker
            label="Category"
            hideLabel
            categories={ordered}
            value={chosen}
            onChange={(id) => {
              form.clearErrors("categoryId");
              form.setValue("categoryId", id, { shouldDirty: true });
              setOpen(false);
            }}
            error={error}
          />
        </div>
      )}
    </div>
  );
}

/** Everything but the amount, a line each (UI.md 3.3). */
function DetailsCard({ edit }: { edit: Edit }) {
  const { form, today, isSaving } = edit;
  const type = form.watch("type");
  const day = fromLocalDate(today);
  return (
    <Card className="divide-y divide-border overflow-hidden md:border md:border-border">
      <CategoryRow form={form} type={type} />
      <Controller
        control={form.control}
        name="date"
        render={({ field }) => (
          <DateRow
            label="Date"
            value={field.value}
            text={
              field.value === undefined
                ? "Pick a date"
                : dayLabel(fromLocalDate(field.value), day, addDays(day, -1))
            }
            onChange={field.onChange}
            today={today}
            error={form.formState.errors.date?.message}
            disabled={isSaving}
          />
        )}
      />
      <PayeeAndNote form={form} disabled={isSaving} payeeLabel={payeeLabel(type)} rows />
    </Card>
  );
}

interface EditActionsProps {
  edit: Edit;
  amountRef: RefObject<MoneyInputHandle | null>;
  /** The amount is being typed on a phone, on the app's own keys. */
  typing: boolean;
}

/** Change amount until something changed, then Save changes; the keypad while typing on a phone. */
function EditActions({ edit, amountRef, typing }: EditActionsProps) {
  const { form, missing, isChanged, isSaving } = edit;
  const amount = form.watch("amount");
  return (
    <SheetActions>
      {typing && (
        <>
          <p aria-live="polite" className="sr-only">
            {amount !== null && formatRupees(amount)}
          </p>
          <AmountKeypad onPress={(key) => amountRef.current?.press(key)} />
        </>
      )}
      {missing !== "" && (
        <p aria-live="polite" className="text-center text-caption text-text-muted">
          {missing}
        </p>
      )}
      {isChanged ? (
        <Button key="save" type="submit" size="lg" busy={isSaving} disabled={missing !== ""}>
          Save changes
        </Button>
      ) : (
        <Button
          key="change"
          type="button"
          size="lg"
          // Keeps the focus in the amount, whose leaving closes the keypad.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => (typing ? amountRef.current?.blur() : amountRef.current?.focus())}
        >
          {typing ? "Done" : "Change amount"}
        </Button>
      )}
    </SheetActions>
  );
}

interface EditTransactionFormProps {
  onSaved: () => void;
  transaction: TransactionResponse;
  onDelete: () => void;
}

/**
 * The page of one expense or income I entered myself (UI.md 2.2, 3.3): its amount, its details a
 * line each, and Delete. Switching the type clears the category, so one of the new type must be
 * picked (FR-4.4).
 */
export function EditTransactionForm({ onSaved, transaction, onDelete }: EditTransactionFormProps) {
  const isLaptop = useMediaQuery("(min-width: 768px)");
  const edit = useAddTransactionForm({ onSaved, transaction });
  const amountRef = useRef<MoneyInputHandle>(null);
  const [inAmount, setInAmount] = useState(false);
  const { form, submitEdit, changeType, isSaving } = edit;
  return (
    <form onSubmit={submitEdit} noValidate className="flex flex-col gap-4">
      <TypeField hideLabel value={form.watch("type")} onChange={changeType} disabled={isSaving} />
      <Card className="px-4 py-6 md:py-0">
        <Controller
          control={form.control}
          name="amount"
          render={({ field }) => (
            <MoneyInput
              ref={amountRef}
              label="Amount"
              size="hero"
              ownKeypad={!isLaptop}
              value={field.value}
              onChange={field.onChange}
              onFocus={() => setInAmount(true)}
              onBlur={() => setInAmount(false)}
              error={form.formState.errors.amount?.message}
              disabled={isSaving}
            />
          )}
        />
      </Card>
      <DetailsCard edit={edit} />
      <Button type="button" variant="danger-ghost" disabled={isSaving} onClick={onDelete}>
        Delete
      </Button>
      <EditActions edit={edit} amountRef={amountRef} typing={inAmount && !isLaptop} />
    </form>
  );
}
