import {
  type BillResponse,
  DEFAULT_TIMEZONE,
  TEXT_LIMITS,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import { Controller } from "react-hook-form";
import { CategoryPicker } from "@/components/CategoryPicker.js";
import { DateField } from "@/components/DateField.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { TextArea } from "@/components/TextArea.js";
import { TextField } from "@/components/TextField.js";
import { Button } from "@/components/ui/button.js";
import { useCategories } from "@/features/categories/api.js";
import { useMe } from "@/features/users/api.js";
import { useBillForm } from "../use-bill-form.js";

const FREQUENCIES = [
  { value: "monthly", label: "Monthly" },
  { value: "quarterly", label: "Every 3 months" },
];

type BillForm = ReturnType<typeof useBillForm>["form"];

/** Frequency, the next due date and a note (FR-7.1 to FR-7.3). */
function ScheduleFields({ form, isSaving }: { form: BillForm; isSaving: boolean }) {
  const { control, formState } = form;
  const { data: me } = useMe();
  const today = toLocalDate(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  return (
    <>
      <Controller
        control={control}
        name="frequency"
        render={({ field }) => (
          <SegmentedControl
            label="Repeats"
            options={FREQUENCIES}
            value={field.value}
            onChange={field.onChange}
            disabled={isSaving}
          />
        )}
      />
      <Controller
        control={control}
        name="nextDueDate"
        render={({ field }) => (
          <DateField
            label="Next due date"
            value={field.value}
            onChange={field.onChange}
            today={today}
            error={formState.errors.nextDueDate?.message}
            disabled={isSaving}
          />
        )}
      />
      <Controller
        control={control}
        name="note"
        render={({ field }) => (
          <TextArea
            label="Note"
            disabled={isSaving}
            error={formState.errors.note?.message}
            maxLength={TEXT_LIMITS.note}
            onChange={field.onChange}
            value={field.value}
          />
        )}
      />
    </>
  );
}

function BillForm({ bill, onSaved }: { bill: BillResponse | null; onSaved: () => void }) {
  const { data: categories = [] } = useCategories();
  // A bill is an expense, so only expense categories; new bills start in Bills (FR-7.1).
  const expense = categories.filter((c) => c.type === "expense");
  const billsCategory = expense.find((c) => c.name === "Bills")?.id ?? null;
  const { data: me } = useMe();
  const today = toLocalDate(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  const { form, submit, isSaving } = useBillForm(
    bill,
    { categoryId: billsCategory, today },
    onSaved,
  );
  const { control, formState } = form;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Name"
            error={formState.errors.name?.message}
            disabled={isSaving}
            maxLength={TEXT_LIMITS.billName}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="amount"
        render={({ field }) => (
          <MoneyInput
            label="Amount"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.amount?.message}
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
            categories={expense}
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.categoryId?.message}
          />
        )}
      />
      <ScheduleFields form={form} isSaving={isSaving} />
      <Button type="submit" size="lg" busy={isSaving}>
        Save
      </Button>
    </form>
  );
}

interface BillFormSheetProps {
  /** The bill to edit, or null for a new one. */
  bill: BillResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** New or edit bill (UI.md 3.5): name, amount, category, frequency, next due date and note. */
export function BillFormSheet({ bill, open, onOpenChange }: BillFormSheetProps) {
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={bill === null ? "New bill" : "Edit bill"}
    >
      {open && <BillForm bill={bill} onSaved={() => onOpenChange(false)} />}
    </ResponsiveDrawer>
  );
}
