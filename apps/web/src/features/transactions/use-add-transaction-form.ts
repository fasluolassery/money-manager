import {
  type CreateTransactionBody,
  createTransactionBodySchema,
  DEFAULT_TIMEZONE,
  formatRupees,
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
import { useCategories } from "@/features/categories/api.js";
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
/** One failure message at a time: a new try takes the last one away. */
const SAVE_FAILED_TOAST = "save-failed";
const UPDATED = { expense: "Expense updated", income: "Income updated" } as const;

type FieldErrors = { field: string; message: string }[];

/** Whether the component is still on screen, for what finishes later. */
function useMounted() {
  const mounted = React.useRef(false);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return mounted;
}

/** "Food, ₹250 saved", or the payee's name when there is one, with Undo (UI.md 7.1). */
function useSavedToast() {
  const { data: categories } = useCategories();
  const moveToTrash = useMoveToTrash();
  return (saved: TransactionResponse) => {
    const category = categories?.find(({ id }) => (id as string) === saved.categoryId);
    const name = saved.payee ?? category?.name ?? "Transaction";
    toast.success(`${name}, ${formatRupees(saved.amount)} saved`, {
      duration: ACTION_TOAST_MS,
      action: { label: "Undo", onClick: () => moveToTrash.mutate(saved) },
    });
  };
}

/**
 * Saves a transaction, one at a time: closes the page at once and toasts with Undo (UI.md 7.1,
 * 6.5); field errors go to the form; anything else toasts with Retry, which resends the same body
 * and so the same retry key (FR-4.14), also after the page was closed.
 */
function useSaveTransaction(callbacks: {
  onSaved: () => void;
  onFieldErrors: (e: FieldErrors) => void;
}) {
  const create = useCreateTransaction();
  const savedToast = useSavedToast();
  const mounted = useMounted();
  const saving = React.useRef(false);

  async function save(body: CreateTransactionBody) {
    if (saving.current) return;
    saving.current = true;
    toast.dismiss(SAVE_FAILED_TOAST);
    try {
      const saved = await create.mutateAsync(body);
      if (mounted.current) callbacks.onSaved();
      savedToast(saved);
    } catch (error) {
      const fields = saveErrorFields(error);
      if (fields.length > 0 && mounted.current) return callbacks.onFieldErrors(fields);
      toast.error(saveErrorMessage(error), {
        id: SAVE_FAILED_TOAST,
        duration: Number.POSITIVE_INFINITY,
        action: { label: "Retry", onClick: () => void save(body) },
      });
    } finally {
      saving.current = false;
    }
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

/** What both request bodies share; the schemas check the rest. */
function bodyFields({ date, ...values }: AddTransactionValues) {
  return { ...values, date: date === undefined ? undefined : fromLocalDate(date) };
}

type Checked<Body> =
  | { success: true; data: Body }
  | { success: false; error: { issues: { path: PropertyKey[]; message: string }[] } };

/** What Save still needs (UI.md 2.1), or nothing once it can save. */
function missingToSave(hasAmount: boolean, hasCategory: boolean): string {
  if (hasAmount) return hasCategory ? "" : "Pick a category to save";
  return hasCategory ? "Enter an amount to save" : "Enter an amount and pick a category";
}

/**
 * The form of the Add page (UI.md 2.1, 3.2) and of the edit sheet. Adding uses one
 * `idempotencyKey` per opening, reused by Retry and by another tap, so a repeated save never makes
 * a second transaction (FR-4.14). A failure keeps everything typed.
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
  const hasAmount = amount !== null && amount > 0;

  function showFieldErrors(errors: FieldErrors) {
    for (const { field, message } of errors) {
      if (isField(field)) form.setError(field, { message });
    }
  }
  const callbacks = { onSaved, onFieldErrors: showFieldErrors };
  const create = useSaveTransaction(callbacks);
  const edit = useSaveEdit(callbacks);

  function sendIfValid<Body>(checked: Checked<Body>, send: (body: Body) => void) {
    if (checked.success) return send(checked.data);
    showFieldErrors(
      checked.error.issues.map((i) => ({ field: String(i.path[0]), message: i.message })),
    );
  }

  const submitEdit = form.handleSubmit((values) => {
    if (transaction === undefined) return;
    const body = { ...bodyFields(values), version: transaction.version };
    sendIfValid(updateTransactionBodySchema.safeParse(body), (data) =>
      edit.save(transaction.id, data),
    );
  });

  /** Tapping a category on the Add page saves (FR-4.9); nothing happens while a save is under way. */
  function saveWithCategory(categoryId: string) {
    if (create.isSaving) return;
    form.clearErrors();
    form.setValue("categoryId", categoryId);
    const body = { ...bodyFields(form.getValues()), idempotencyKey };
    sendIfValid(createTransactionBodySchema.safeParse(body), (data) => void create.save(data));
  }

  function changeType(type: TransactionType) {
    form.setValue("type", type);
    form.setValue("categoryId", null);
  }

  return {
    form,
    today,
    submitEdit,
    saveWithCategory,
    changeType,
    hasAmount,
    isChanged: form.formState.isDirty,
    missing: missingToSave(hasAmount, categoryId !== null),
    isSaving: create.isSaving || edit.isSaving,
  };
}
