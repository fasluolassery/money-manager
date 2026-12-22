import { type CategoryId, type CategoryResponse, RULE_MESSAGES } from "@money-manager/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { saveErrorMessage } from "@/features/users/api.js";
import { ApiError } from "@/lib/api-client.js";
import { handleStaleRecord } from "@/lib/handle-stale-record.js";
import { queryKeys } from "@/lib/query-keys.js";
import { useDeleteCategory } from "./api.js";

const needsMoveTarget = (error: unknown) =>
  error instanceof ApiError && error.message === RULE_MESSAGES.moveTargetRequired;

/**
 * Deleting a category (FR-5.8): confirm first; if it still has transactions or bills, the server
 * asks for a category of the same type to move them to, and the dialog shows that picker.
 */
export function useDeleteCategoryFlow(onDeleted: () => void) {
  const queryClient = useQueryClient();
  const remove = useDeleteCategory();
  const [category, setCategory] = useState<CategoryResponse | null>(null);
  const [needsMove, setNeedsMove] = useState(false);
  const [moveTo, setMoveTo] = useState("");

  function close() {
    setCategory(null);
    setNeedsMove(false);
    setMoveTo("");
  }

  function confirm() {
    if (category === null) return;
    const body = {
      version: category.version,
      ...(needsMove ? { moveToCategoryId: moveTo as CategoryId } : {}),
    };
    remove.mutate(
      { id: category.id, body },
      {
        onSuccess: () => {
          toast.success(`${category.name} deleted`);
          close();
          onDeleted();
        },
        onError: (error) => {
          if (needsMoveTarget(error)) return setNeedsMove(true);
          close();
          if (!handleStaleRecord(error, queryClient, queryKeys.categories.all()))
            toast.error(saveErrorMessage(error));
        },
      },
    );
  }

  return {
    category,
    needsMove,
    moveTo,
    setMoveTo,
    start: setCategory,
    close,
    confirm,
    isDeleting: remove.isPending,
  };
}
