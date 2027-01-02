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
  type UpdateTransactionBody,
  updateTransactionBodySchema,
} from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { saveErrorFields, saveErrorMessage, useMe } from "@/features/users/api.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useCreateTransaction, useMoveToTrash, useUpdateTransaction } from "./api.js";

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
const UPDATED = { expense: "Expense updated", income: "Income updated" } as const;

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
 * Saves an edit (FR-5.1, UI.md 2.2): closes the sheet and toasts "Expense updated"; a stale edit
 * shows Reload (DESIGN 4.7); field errors go to the form; anything else toasts the message.
 */
function useSaveEdit(callbacks: { onSaved: () => void; onFieldErrors: (e: FieldErrors) => void }) {
  const update = useUpdateTransaction();
  const queryClient = useQueryClient();

  function save(id: string, body: UpdateTransactionBody) {
    update.mutate(
      { id, body },
      {
        onSuccess: (transaction) => {
          callbacks.onSaved();
          toast.success(UPDATED[transaction.type]);
        },
        onError: (error) => {
          if (
            handleStaleRecord(error, queryClient, queryKeys.transactions.all(), callbacks.onSaved)
          )
            return;
          const fields = saveErrorFields(error);
          if (fields.length > 0) return callbacks.onFieldErrors(fields);
          toast.error(saveErrorMessage(error));
        },
      },
    );
  }

  return { save, isSaving: update.isPending };
}

/** The form's starting values: a new expense dated today, or the transaction being edited. */
function startingValues(today: Date, transaction?: TransactionResponse): AddTransactionValues {
  if (transaction === undefined) {
    return { type: "expense", amount: null, categoryId: null, date: today, payee: "", note: "" };
  }
  return {
    type: transaction.type,
    amount: transaction.amount,
    categoryId: transaction.categoryId,
    date: toLocalDate(transaction.date),
    payee: transaction.payee ?? "",
    note: transaction.note ?? "",
  };
}

/** The checked request body: a new transaction, or the edit with the version it last saw. */
function parseBody(
  values: AddTransactionValues,
  idempotencyKey: string,
  editing?: TransactionResponse,
) {
  const fields = {
    type: values.type,
    amount: values.amount,
    categoryId: values.categoryId,
    date: values.date === undefined ? undefined : fromLocalDate(values.date),
    payee: values.payee,
    note: values.note,
  };
  return editing === undefined
    ? {
        kind: "create" as const,
        result: createTransactionBodySchema.safeParse({ ...fields, idempotencyKey }),
      }
    : {
        kind: "edit" as const,
        result: updateTransactionBodySchema.safeParse({ ...fields, version: editing.version }),
      };
}

/** What Save still needs (UI.md 2.1), or nothing once it can save. */
function missingToSave(hasAmount: boolean, hasCategory: boolean): string {
  if (hasAmount) return hasCategory ? "" : "Pick a category to save";
  return hasCategory ? "Enter an amount to save" : "Enter an amount and pick a category";
}

/**
 * The Add sheet's form (UI.md 2.1, 3.2). One `idempotencyKey` per opening of the sheet, reused
 * by Retry, so a retried save never makes a second transaction (FR-4.14). Saving closes the
 * sheet straight away and toasts with Undo (UI.md 7.1); a failure keeps everything typed.
 */
export function useAddTransactionForm({
  onSaved,
  transaction,
}: {
  onSaved: () => void;
  /** The manual transaction to edit; leave out to add a new one (UI.md 2.2). */
  transaction?: TransactionResponse;
}) {
  const me = useMe();
  const [idempotencyKey] = React.useState(() => crypto.randomUUID());
  const today = React.useMemo(
    () => toLocalDate(todayIn(me.data?.timezone ?? DEFAULT_TIMEZONE, new Date())),
    [me.data?.timezone],
  );
  const form = useForm<AddTransactionValues>({
    defaultValues: startingValues(today, transaction),
  });
  const [amount, categoryId] = form.watch(["amount", "categoryId"]);

  function showFieldErrors(errors: FieldErrors) {
    for (const { field, message } of errors) {
      if (isField(field)) form.setError(field, { message });
    }
  }
  const callbacks = { onSaved, onFieldErrors: showFieldErrors };
  const create = useSaveTransaction(callbacks);
  const edit = useSaveEdit(callbacks);

  const submit = form.handleSubmit((values) => {
    if (values.amount === null || values.categoryId === null) return;
    const parsed = parseBody(values, idempotencyKey, transaction);
    if (!parsed.result.success) {
      return showFieldErrors(
        parsed.result.error.issues.map((i) => ({ field: String(i.path[0]), message: i.message })),
      );
    }
    if (parsed.kind === "create") return create.save(parsed.result.data);
    if (transaction !== undefined) edit.save(transaction.id, parsed.result.data);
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
    missing: missingToSave(amount !== null && amount > 0, categoryId !== null),
    isSaving: create.isSaving || edit.isSaving,
  };
}
