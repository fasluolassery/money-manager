import type { CategoryResponse } from "@money-manager/shared";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";
import { RadioGroup } from "@/components/RadioGroup.js";
import type { useDeleteCategoryFlow } from "../use-delete-category.js";

interface DeleteCategoryDialogProps {
  flow: ReturnType<typeof useDeleteCategoryFlow>;
  categories: readonly CategoryResponse[];
}

/** Confirms a delete; for a category in use, also asks where its transactions go (FR-5.8). */
export function DeleteCategoryDialog({ flow, categories }: DeleteCategoryDialogProps) {
  const { category, needsMove, moveTo } = flow;
  const targets = categories.filter(
    (c) => category !== null && c.id !== category.id && c.type === category.type,
  );
  return (
    <ConfirmDialog
      open={category !== null}
      onOpenChange={(open) => !open && flow.close()}
      title={`Delete ${category?.name ?? "category"}?`}
      description={
        needsMove
          ? "It has transactions. Choose a category of the same type to move them to."
          : "This can't be undone."
      }
      confirmLabel={needsMove ? "Move and delete" : "Delete"}
      confirmDisabled={flow.isDeleting || (needsMove && moveTo === "")}
      stayOpen
      onConfirm={flow.confirm}
    >
      {needsMove && (
        <RadioGroup
          label="Move transactions to"
          options={targets.map((c) => ({ value: c.id, label: `${c.emoji} ${c.name}` }))}
          value={moveTo}
          onChange={flow.setMoveTo}
        />
      )}
    </ConfirmDialog>
  );
}
