import {
  DEFAULT_TIMEZONE,
  formatFormDate,
  fromLocalDate,
  type LendingResponse,
  TEXT_LIMITS,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import { Controller } from "react-hook-form";
import { DateField } from "@/components/DateField.js";
import { DeadlineField } from "@/components/DeadlineField.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { TextArea } from "@/components/TextArea.js";
import { Button } from "@/components/ui/button.js";
import { useMe } from "@/features/users/api.js";
import { useLendingForm } from "../use-lending-form.js";
import { PersonField } from "./PersonField.js";

const DIRECTIONS = [
  { value: "lent", label: "I lent" },
  { value: "borrowed", label: "I borrowed" },
];

type LendingForm = ReturnType<typeof useLendingForm>["form"];

/** I lent or I borrowed; locked once the record has repayments (FR-8.12). */
function DirectionField({
  form,
  locked,
  isSaving,
}: {
  form: LendingForm;
  locked: boolean;
  isSaving: boolean;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Controller
        control={form.control}
        name="direction"
        render={({ field }) => (
          <SegmentedControl
            label="Direction"
            options={DIRECTIONS}
            value={field.value}
            onChange={field.onChange}
            disabled={locked || isSaving}
          />
        )}
      />
      {locked && (
        <p className="text-caption text-text-muted">
          This record has repayments, so lent or borrowed can't change.
        </p>
      )}
      {form.formState.errors.direction?.message && (
        <p className="text-caption text-alert" role="alert">
          {form.formState.errors.direction.message}
        </p>
      )}
    </div>
  );
}

/** The record's date (not in the future) and an optional due date from that day on (FR-9.4). */
function DateFields({
  form,
  isSaving,
  today,
}: {
  form: LendingForm;
  isSaving: boolean;
  today: Date;
}) {
  const { control, formState, watch } = form;
  const date = watch("date") ?? today;
  return (
    <>
      <Controller
        control={control}
        name="date"
        render={({ field }) => (
          <DateField
            label="Date"
            disableFuture
            today={today}
            disabled={isSaving}
            error={formState.errors.date?.message}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        control={control}
        name="dueDate"
        render={({ field }) => (
          <DeadlineField
            label="Due date"
            value={field.value}
            onChange={field.onChange}
            today={today}
            earliest={date}
            formatDate={(day) => formatFormDate(fromLocalDate(day))}
            error={formState.errors.dueDate?.message}
            disabled={isSaving}
          />
        )}
      />
    </>
  );
}

function LendingForm({ record, onSaved }: { record: LendingResponse | null; onSaved: () => void }) {
  const { data: me } = useMe();
  const today = toLocalDate(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  const { form, submit, isSaving } = useLendingForm(record, today, onSaved);
  const { control, formState } = form;
  const locked = record !== null && record.repayments.length > 0;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <DirectionField form={form} locked={locked} isSaving={isSaving} />
      <Controller
        control={control}
        name="person"
        render={({ field }) => (
          <PersonField
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.person?.message}
            disabled={isSaving}
          />
        )}
      />
      <Controller
        control={control}
        name="amount"
        render={({ field }) => (
          <MoneyInput
            label="Amount"
            disabled={isSaving}
            error={formState.errors.amount?.message}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <DateFields form={form} isSaving={isSaving} today={today} />
      <Controller
        control={control}
        name="note"
        render={({ field }) => (
          <TextArea
            label="Note"
            value={field.value}
            onChange={field.onChange}
            maxLength={TEXT_LIMITS.note}
            error={formState.errors.note?.message}
            disabled={isSaving}
          />
        )}
      />
      <Button type="submit" size="lg" busy={isSaving}>
        Save
      </Button>
    </form>
  );
}

interface LendingFormSheetProps {
  /** The record to edit, or null for a new one. */
  record: LendingResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** New or edit lending record (UI.md 3.12): direction, person, amount, date, due date, note. */
export function LendingFormSheet({ record, open, onOpenChange }: LendingFormSheetProps) {
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={record === null ? "New lending record" : "Edit lending record"}
    >
      {open && <LendingForm record={record} onSaved={() => onOpenChange(false)} />}
    </ResponsiveDrawer>
  );
}
