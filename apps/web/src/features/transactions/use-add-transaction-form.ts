import {
  type CreateTransactionBody,
  createTransactionBodySchema,
  DEFAULT_TIMEZONE,
  fromLocalDate,
  type Paise,
  type TransactionResponse,
  type TransactionType,
  todayIn,
  toLocalDate,
} from "@money-manager/shared";
import * as React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { saveErrorFields, saveErrorMessage, useMe } from "@/features/users/api.js";
import { useCreateTransaction, useMoveToTrash } from "./api.js";

export type AddTransactionValues = {
  type: TransactionType;
  amount: Paise | null;
  categoryId: string | null;
  date: Date | undefined;
  payee: string;
  note: string;
};

const FIELDS = ["type", "amount", "categoryId", "date", "payee", "note"] as const;
const isField = (name: string): name is (typeof FIELDS)[number] =>
  (FIELDS as readonly string[]).includes(name);

/** Toasts last 6 seconds when they carry an action (UI.md 7.2); errors stay until dismissed. */
const ACTION_TOAST_MS = 6000;
const SAVED = { expense: "Expense saved", income: "Income saved" } as const;

type FieldErrors = { field: string; message: string }[];

/**
 * Saves a transaction: closes the sheet at once and toasts with Undo (UI.md 7.1, 6.5); field
 * errors go to the form; anything else toasts with Retry, which resends the same body and
 * so the same retry key (FR-4.14).
 */
function useSaveTransaction(callbacks: {
  onSaved: () => void;
  onFieldErrors: (e: FieldErrors) => void;
}) {
  const create = useCreateTransaction();
  const moveToTrash = useMoveToTrash();

  function savedToast(transaction: TransactionResponse) {
    toast.success(SAVED[transaction.type], {
      duration: ACTION_TOAST_MS,
      action: { label: "Undo", onClick: () => moveToTrash.mutate(transaction) },
    });
  }

  function save(body: CreateTransactionBody) {
    create.mutate(body, {
      onSuccess: (transaction) => {
        callbacks.onSaved();
        savedToast(transaction);
      },
      onError: (error) => {
        const fields = saveErrorFields(error);
        if (fields.length > 0) return callbacks.onFieldErrors(fields);
        toast.error(saveErrorMessage(error), {
          duration: Number.POSITIVE_INFINITY,
          action: { label: "Retry", onClick: () => save(body) },
        });
      },
    });
  }

  return { save, isSaving: create.isPending };
}

/**
 * The Add sheet's form (UI.md 2.1, 3.2). One `idempotencyKey` per opening of the sheet, reused
 * by Retry, so a retried save never makes a second transaction (FR-4.14). Saving closes the
 * sheet straight away and toasts with Undo (UI.md 7.1); a failure keeps everything typed.
 */
export function useAddTransactionForm({ onSaved }: { onSaved: () => void }) {
  const me = useMe();
  const [idempotencyKey] = React.useState(() => crypto.randomUUID());
  const today = React.useMemo(
    () => toLocalDate(todayIn(me.data?.timezone ?? DEFAULT_TIMEZONE, new Date())),
    [me.data?.timezone],
  );
  const form = useForm<AddTransactionValues>({
    defaultValues: {
      type: "expense",
      amount: null,
      categoryId: null,
      date: today,
      payee: "",
      note: "",
    },
  });
  const [amount, categoryId] = form.watch(["amount", "categoryId"]);

  function showFieldErrors(errors: FieldErrors) {
    for (const { field, message } of errors) {
      if (isField(field)) form.setError(field, { message });
    }
  }
  const { save, isSaving } = useSaveTransaction({ onSaved, onFieldErrors: showFieldErrors });

  const submit = form.handleSubmit((values) => {
    if (values.amount === null || values.categoryId === null) return;
    const parsed = createTransactionBodySchema.safeParse({
      type: values.type,
      amount: values.amount,
      categoryId: values.categoryId,
      date: values.date === undefined ? undefined : fromLocalDate(values.date),
      payee: values.payee,
      note: values.note,
      idempotencyKey,
    });
    if (parsed.success) return save(parsed.data);
    showFieldErrors(
      parsed.error.issues.map((i) => ({ field: String(i.path[0]), message: i.message })),
    );
  });

  function changeType(type: TransactionType) {
    form.setValue("type", type);
    form.setValue("categoryId", null);
  }

  return {
    form,
    today,
    submit,
    changeType,
    canSave: amount !== null && amount > 0 && categoryId !== null,
    isSaving,
  };
}
