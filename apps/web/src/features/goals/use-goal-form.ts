import {
  createGoalBodySchema,
  fromLocalDate,
  type GoalResponse,
  type Paise,
  toLocalDate,
  updateGoalBodySchema,
} from "@money-manager/shared";
import { GOAL_LOOK, type IconLook } from "@money-manager/shared/icons";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { saveErrorFields, saveErrorMessage } from "@/features/users/api.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useCreateGoal, useUpdateGoal } from "./api.js";

export type GoalValues = {
  look: IconLook;
  name: string;
  targetAmount: Paise | null;
  deadline: Date | undefined;
};

const FIELDS = ["name", "targetAmount", "deadline"] as const;
const isField = (name: string): name is (typeof FIELDS)[number] =>
  (FIELDS as readonly string[]).includes(name);

function startingValues(goal: GoalResponse | null): GoalValues {
  if (goal === null) return { look: GOAL_LOOK, name: "", targetAmount: null, deadline: undefined };
  return {
    look: { icon: goal.icon, colour: goal.colour },
    name: goal.name,
    targetAmount: goal.targetAmount,
    deadline: goal.deadline === null ? undefined : toLocalDate(goal.deadline),
  };
}

/**
 * The new and edit goal form (UI.md 3.11, FR-6.1). Field errors show under their inputs (DESIGN
 * 9.5), a stale edit shows Reload (DESIGN 4.7), and a save toasts "Goa trip saved" (UI.md 7.1).
 */
export function useGoalForm(goal: GoalResponse | null, onSaved: () => void) {
  const queryClient = useQueryClient();
  const create = useCreateGoal();
  const update = useUpdateGoal();
  // One retry key per opening of the sheet, so a retried create never adds two (DESIGN 6.4).
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const form = useForm<GoalValues>({ defaultValues: startingValues(goal) });

  function showFieldErrors(errors: { field: string; message: string }[]) {
    for (const { field, message } of errors) if (isField(field)) form.setError(field, { message });
  }
  function showError(error: unknown) {
    if (handleStaleRecord(error, queryClient, queryKeys.goals.all(), onSaved)) return;
    const fields = saveErrorFields(error).filter(({ field }) => isField(field));
    if (fields.length > 0) showFieldErrors(fields);
    else toast.error(saveErrorMessage(error));
  }
  const handlers = {
    onSuccess: (saved: GoalResponse) => {
      onSaved();
      toast.success(`${saved.name} saved`);
    },
    onError: showError,
  };

  const submit = form.handleSubmit((values) => {
    const fields = {
      ...values.look,
      name: values.name,
      targetAmount: values.targetAmount ?? undefined,
      deadline: values.deadline === undefined ? null : fromLocalDate(values.deadline),
    };
    const issues = (error: { issues: { path: PropertyKey[]; message: string }[] }) =>
      showFieldErrors(error.issues.map((i) => ({ field: String(i.path[0]), message: i.message })));
    if (goal === null) {
      const parsed = createGoalBodySchema.safeParse({ ...fields, idempotencyKey });
      return parsed.success ? create.mutate(parsed.data, handlers) : issues(parsed.error);
    }
    const parsed = updateGoalBodySchema.safeParse({ ...fields, version: goal.version });
    if (parsed.success) update.mutate({ before: goal, body: parsed.data }, handlers);
    else issues(parsed.error);
  });

  return { form, submit, isSaving: create.isPending || update.isPending };
}
