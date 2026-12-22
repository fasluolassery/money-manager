import { type CategoryResponse, TEXT_LIMITS } from "@money-manager/shared";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { EmojiPicker } from "@/components/emoji-picker/index.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { SegmentedControl } from "@/components/SegmentedControl.js";
import { TextField } from "@/components/TextField.js";
import { Button } from "@/components/ui/button.js";
import { useCategoryForm } from "../use-category-form.js";

const TYPE_OPTIONS = [
  { value: "expense", label: "Expense" },
  { value: "income", label: "Income" },
];

interface EmojiFieldProps {
  value: string;
  onChange: (emoji: string) => void;
  disabled: boolean;
}

/** The category's emoji; tapping it opens the emoji picker (UI.md 5.4). */
function EmojiField({ value, onChange, disabled }: EmojiFieldProps) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <Button
        type="button"
        variant="secondary"
        aria-label={`Emoji: ${value}. Change`}
        onClick={() => setPicking(true)}
        disabled={disabled}
      >
        <span className="text-heading" aria-hidden>
          {value}
        </span>
      </Button>
      <span className="text-body text-text-muted">Emoji</span>
      <EmojiPicker open={picking} onOpenChange={setPicking} value={value} onChange={onChange} />
    </div>
  );
}

interface CategoryFormProps {
  category: CategoryResponse | null;
  onSaved: () => void;
  onDelete: () => void;
}

function CategoryForm({ category, onSaved, onDelete }: CategoryFormProps) {
  const { form, submit, isSaving } = useCategoryForm(category, onSaved);
  const { control, formState } = form;
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-6">
      <Controller
        control={control}
        name="emoji"
        render={({ field }) => (
          <EmojiField value={field.value} onChange={field.onChange} disabled={isSaving} />
        )}
      />
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            label="Name"
            maxLength={TEXT_LIMITS.categoryName}
            value={field.value}
            onChange={field.onChange}
            error={formState.errors.name?.message}
            disabled={isSaving}
          />
        )}
      />
      {category === null && (
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <SegmentedControl
              label="Type"
              options={TYPE_OPTIONS}
              value={field.value}
              onChange={field.onChange}
              disabled={isSaving}
            />
          )}
        />
      )}
      <Button type="submit" size="lg" busy={isSaving}>
        Save
      </Button>
      {category !== null && (
        <Button type="button" variant="danger-ghost" onClick={onDelete}>
          Delete category
        </Button>
      )}
    </form>
  );
}

interface CategoryFormSheetProps {
  /** The category to edit, or null to add one. */
  category: CategoryResponse | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete: (category: CategoryResponse) => void;
}

/** Add a category, or rename it and change its emoji (FR-5.5). */
export function CategoryFormSheet({
  category,
  open,
  onOpenChange,
  onDelete,
}: CategoryFormSheetProps) {
  return (
    <ResponsiveDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={category === null ? "New category" : "Edit category"}
    >
      {open && (
        <CategoryForm
          category={category}
          onSaved={() => onOpenChange(false)}
          onDelete={() => category !== null && onDelete(category)}
        />
      )}
    </ResponsiveDrawer>
  );
}
