import {
  DEFAULT_TIMEZONE,
  formatFormDate,
  fromLocalDate,
  type GoalResponse,
  TEXT_LIMITS,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import { Controller } from "react-hook-form";
import { DeadlineField } from "@/components/DeadlineField.js";
import { EmojiField } from "@/components/EmojiField.js";
import { MoneyInput } from "@/components/MoneyInput.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { TextField } from "@/components/TextField.js";
import { Button } from "@/components/ui/button.js";
import { useMe } from "@/features/users/api.js";
import { useGoalForm } from "../use-goal-form.js";

type GoalForm = ReturnType<typeof useGoalForm>["form"];

/** Target and the optional deadline, from today on (FR-6.1, FR-9.4). */
function TargetAndDeadline({ form, isSaving }: { form: GoalForm; isSaving: boolean }) {
  const { control, formState } = form;
  const { data: me } = useMe();
  const today = toLocalDate(todayIn(me?.timezone ?? DEFAULT_TIMEZONE, new Date()));
  return (
    <>
      <Controller
        control={control}
        name="targetAmount"
        render={({ field }) => (
          <MoneyInput
            label="Target"
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.targetAmount?.message}
            disabled={isSaving}
          />
        )}
      />
      <Controller
        control={control}
        name="deadline"
        render={({ field }) => (
          <DeadlineField
            label="Deadline"
            value={field.value}
            onChange={field.onChange}
            today={today}
            formatDate={(date) => formatFormDate(fromLocalDate(date))}
            error={formState.errors.deadline?.message}
            disabled={isSaving}
          />
        )}
      />
    </>
  );
}

function GoalForm({ goal, onSaved }: { goal: GoalResponse | null; onSaved: () => void }) {
  const { form, submit, isSaving } = useGoalForm(goal, onSaved);
  const { control, formState } = form;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <Controller
        control={control}
        name="icon"
        render={({ field: { value, onChange } }) => (
          <EmojiField label="Icon" disabled={isSaving} value={value} onChange={onChange} />
        )}
      />
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Name"
            error={formState.errors.name?.message}
            disabled={isSaving}
            maxLength={TEXT_LIMITS.goalName}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <TargetAndDeadline form={form} isSaving={isSaving} />
      <Button type="submit" size="lg" busy={isSaving}>
        Save
      </Button>
    </form>
  );
}

interface GoalFormSheetProps {
  /** The goal to edit, or null for a new one. */
  goal: GoalResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** New or edit goal (UI.md 3.11): icon, name, target and an optional deadline (FR-6.1). */
export function GoalFormSheet({ goal, open, onOpenChange }: GoalFormSheetProps) {
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={goal === null ? "New goal" : "Edit goal"}
    >
      {open && <GoalForm goal={goal} onSaved={() => onOpenChange(false)} />}
    </ResponsiveDrawer>
  );
}
