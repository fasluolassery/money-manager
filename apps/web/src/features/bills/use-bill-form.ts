import {
  type BillFrequency,
  type BillResponse,
  createBillBodySchema,
  fromLocalDate,
  type Paise,
  toLocalDate,
  updateBillBodySchema,
} from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { saveErrorFields, saveErrorMessage } from "@/features/users/api.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useCreateBill, useUpdateBill } from "./api.js";

export type BillValues = {
  name: string;
  amount: Paise | null;
  categoryId: string | null;
  frequency: BillFrequency;
  nextDueDate: Date | undefined;
  note: string;
};

const FIELDS = ["name", "amount", "categoryId", "frequency", "nextDueDate", "note"] as const;
const isField = (name: string): name is (typeof FIELDS)[number] =>
  (FIELDS as readonly string[]).includes(name);

type NewBillDefaults = { categoryId: string | null; today: Date };

function startingValues(bill: BillResponse | null, defaults: NewBillDefaults): BillValues {
  if (bill === null) {
    return {
      name: "",
      amount: null,
      categoryId: defaults.categoryId,
      frequency: "monthly",
      nextDueDate: defaults.today,
      note: "",
    };
  }
  return {
    name: bill.name,
    amount: bill.amount,
    categoryId: bill.categoryId,
    frequency: bill.frequency,
    nextDueDate: toLocalDate(bill.nextDueDate),
    note: bill.note ?? "",
  };
}

/**
 * The new and edit bill form (UI.md 3.5, FR-7.1). New bills start in the Bills category (FR-7.1),
 * due today until another date is picked.
 * Field errors show under their inputs (DESIGN 9.5), a stale edit shows Reload (DESIGN 4.7), and
 * a save toasts "Electricity saved" (UI.md 7.1).
 */
export function useBillForm(
  bill: BillResponse | null,
  defaults: NewBillDefaults,
  onSaved: () => void,
) {
  const queryClient = useQueryClient();
  const create = useCreateBill();
  const update = useUpdateBill();
  // One retry key per opening of the sheet, so a retried create never adds two (DESIGN 6.4).
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const form = useForm<BillValues>({ defaultValues: startingValues(bill, defaults) });

  function showFieldErrors(errors: { field: string; message: string }[]) {
    for (const { field, message } of errors) if (isField(field)) form.setError(field, { message });
  }
  const handlers = {
    onSuccess: (saved: BillResponse) => {
      onSaved();
      toast.success(`${saved.name} saved`);
    },
    onError: (error: unknown) => {
      if (handleStaleRecord(error, queryClient, queryKeys.bills.all(), onSaved)) return;
      const fields = saveErrorFields(error).filter(({ field }) => isField(field));
      if (fields.length > 0) showFieldErrors(fields);
      else toast.error(saveErrorMessage(error));
    },
  };

  const submit = form.handleSubmit((values) => {
    const fields = {
      name: values.name,
      amount: values.amount ?? undefined,
      categoryId: values.categoryId ?? undefined,
      frequency: values.frequency,
      nextDueDate: values.nextDueDate === undefined ? undefined : fromLocalDate(values.nextDueDate),
      note: values.note,
    };
    const issues = (error: { issues: { path: PropertyKey[]; message: string }[] }) =>
      showFieldErrors(error.issues.map((i) => ({ field: String(i.path[0]), message: i.message })));
    if (bill === null) {
      const parsed = createBillBodySchema.safeParse({ ...fields, idempotencyKey });
      return parsed.success ? create.mutate(parsed.data, handlers) : issues(parsed.error);
    }
    const parsed = updateBillBodySchema.safeParse({ ...fields, version: bill.version });
    if (parsed.success) update.mutate({ id: bill.id, body: parsed.data }, handlers);
    else issues(parsed.error);
  });

  return { form, submit, isSaving: create.isPending || update.isPending };
}
