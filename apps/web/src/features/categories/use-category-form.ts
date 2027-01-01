import type { CategoryResponse, UserCategoryType } from "@money-manager/shared";
import { type IconLook, PLAIN_LOOK } from "@money-manager/shared/icons";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { saveErrorFields, saveErrorMessage } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useCreateCategory, useUpdateCategory } from "./api.js";

export type CategoryValues = { name: string; look: IconLook; type: UserCategoryType };

const FIELDS = ["name", "type"] as const;
const isField = (name: string): name is (typeof FIELDS)[number] =>
  (FIELDS as readonly string[]).includes(name);

/** A new category starts as an expense with a plain icon (FR-5.5). */
const NEW_CATEGORY: CategoryValues = { name: "", look: PLAIN_LOOK, type: "expense" };

/**
 * The add and edit category form (FR-5.5). A duplicate name shows the server's `409` message
 * under the name (DESIGN 9.5); a stale edit shows the Reload toast (DESIGN 4.7).
 */
export function useCategoryForm(category: CategoryResponse | null, onSaved: () => void) {
  const queryClient = useQueryClient();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  // One retry key per opening of the sheet, so a retried create never adds two (DESIGN 6.4).
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const form = useForm<CategoryValues>({
    defaultValues:
      category === null
        ? NEW_CATEGORY
        : {
            name: category.name,
            look: { icon: category.icon, colour: category.colour },
            type: toUserType(category.type),
          },
  });

  function showError(error: unknown) {
    if (handleStaleRecord(error, queryClient, queryKeys.categories.all(), onSaved)) return;
    if (error instanceof ApiError && error.code === "CONFLICT") {
      form.setError("name", { message: error.message });
      return;
    }
    const fields = saveErrorFields(error).filter(({ field }) => isField(field));
    for (const { field, message } of fields) if (isField(field)) form.setError(field, { message });
    if (fields.length === 0) toast.error(saveErrorMessage(error));
  }

  const handlers = { onSuccess: onSaved, onError: showError };
  const submit = form.handleSubmit(({ look, type, ...values }) => {
    const name = values.name.trim();
    if (category === null) create.mutate({ ...look, name, type, idempotencyKey }, handlers);
    else
      update.mutate(
        { id: category.id, body: { version: category.version, name, ...look } },
        handlers,
      );
  });

  return { form, submit, isSaving: create.isPending || update.isPending };
}

function toUserType(type: CategoryResponse["type"]): UserCategoryType {
  return type === "income" ? "income" : "expense";
}
