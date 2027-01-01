import {
  createLendingBodySchema,
  fromLocalDate,
  type LendingDirection,
  type LendingResponse,
  type Paise,
  RULE_MESSAGES,
  toLocalDate,
  updateLendingBodySchema,
} from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { saveErrorFields, saveErrorMessage } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { announceLendingSave } from "./announce.js";
import { useCreateLending, useUpdateLending } from "./api.js";

export type LendingValues = {
  direction: LendingDirection;
  person: string;
  amount: Paise | null;
  date: Date | undefined;
  dueDate: Date | undefined;
  note: string;
};

const FIELDS = ["direction", "person", "amount", "date", "dueDate", "note"] as const;
const isField = (name: string): name is (typeof FIELDS)[number] =>
  (FIELDS as readonly string[]).includes(name);

/** The server's rule messages that belong under one field (FR-8.11, FR-8.12). */
const RULE_FIELDS = new Map<string, (typeof FIELDS)[number]>([
  [RULE_MESSAGES.lendingAmountBelowRepaid, "amount"],
  [RULE_MESSAGES.lendingDirectionLocked, "direction"],
]);

function startingValues(record: LendingResponse | null, today: Date): LendingValues {
  if (record === null) {
    return {
      direction: "lent",
      person: "",
      amount: null,
      date: today,
      dueDate: undefined,
      note: "",
    };
  }
  return {
    direction: record.direction,
    person: record.person,
    amount: record.amount,
    date: toLocalDate(record.date),
    dueDate: record.dueDate === null ? undefined : toLocalDate(record.dueDate),
    note: record.note ?? "",
  };
}

const toFields = (values: LendingValues) => ({
  direction: values.direction,
  person: values.person,
  amount: values.amount ?? undefined,
  date: values.date === undefined ? undefined : fromLocalDate(values.date),
  dueDate: values.dueDate === undefined ? null : fromLocalDate(values.dueDate),
  note: values.note,
});

/**
 * The new and edit lending record form (UI.md 3.12, FR-8.1). Field errors and the server's rule
 * messages show under their inputs (DESIGN 9.5), a stale edit shows Reload (DESIGN 4.7), and a
 * save toasts "Lending record saved" (UI.md 7.1).
 */
export function useLendingForm(record: LendingResponse | null, today: Date, onSaved: () => void) {
  const queryClient = useQueryClient();
  const create = useCreateLending();
  const update = useUpdateLending();
  // One retry key per opening of the sheet, so a retried create never adds two (DESIGN 6.4).
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const form = useForm<LendingValues>({ defaultValues: startingValues(record, today) });

  const showFieldErrors = (errors: { field: string; message: string }[]) => {
    for (const { field, message } of errors) if (isField(field)) form.setError(field, { message });
  };
  const handlers = {
    onSuccess: (saved: LendingResponse) => {
      onSaved();
      announceLendingSave(saved, record, "Lending record saved");
    },
    onError: (error: unknown) => {
      if (handleStaleRecord(error, queryClient, queryKeys.lending.all(), onSaved)) return;
      const ruleField = error instanceof ApiError ? RULE_FIELDS.get(error.message) : undefined;
      if (ruleField !== undefined)
        return showFieldErrors([{ field: ruleField, message: (error as ApiError).message }]);
      const fields = saveErrorFields(error).filter(({ field }) => isField(field));
      if (fields.length > 0) showFieldErrors(fields);
      else toast.error(saveErrorMessage(error));
    },
  };
  const issues = (error: { issues: { path: PropertyKey[]; message: string }[] }) =>
    showFieldErrors(error.issues.map((i) => ({ field: String(i.path[0]), message: i.message })));

  const submit = form.handleSubmit((values) => {
    if (record === null) {
      const parsed = createLendingBodySchema.safeParse({ ...toFields(values), idempotencyKey });
      return parsed.success ? create.mutate(parsed.data, handlers) : issues(parsed.error);
    }
    const parsed = updateLendingBodySchema.safeParse({
      ...toFields(values),
      version: record.version,
    });
    if (parsed.success) update.mutate({ record, body: parsed.data }, handlers);
    else issues(parsed.error);
  });

  return { form, submit, isSaving: create.isPending || update.isPending };
}
