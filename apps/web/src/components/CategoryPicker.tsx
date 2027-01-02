import type { CategoryResponse } from "@money-manager/shared";
import { Check } from "lucide-react";
import { m } from "motion/react";
import * as React from "react";
import { IconTile } from "@/components/icon-tile/index.js";
import { pressScale, spring } from "@/lib/motion.js";
import { cn } from "@/lib/utils.js";

interface CategoryTileProps {
  category: CategoryResponse;
  selected: boolean;
  onSelect: () => void;
}

/**
 * One category: its icon above the name, at least 72px tall (UI.md 5.3). A long name ends with
 * "…" and the full name is the accessible label. Selecting it plays the small spring pop (6.3).
 */
export function CategoryTile({ category, selected, onSelect }: CategoryTileProps) {
  return (
    <m.button
      type="button"
      aria-pressed={selected}
      aria-label={category.name}
      onClick={onSelect}
      {...pressScale}
      animate={selected ? { scale: [1, 1.06, 1] } : { scale: 1 }}
      transition={spring}
      className={cn(
        "relative flex min-h-[72px] min-w-0 flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] border p-2",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        selected
          ? "border-primary bg-primary-soft"
          : "border-border bg-surface hover:bg-surface-muted",
      )}
    >
      <IconTile icon={category.icon} colour={category.colour} />
      <span aria-hidden className="w-full truncate text-center text-caption text-text">
        {category.name}
      </span>
      {selected && (
        <m.span
          aria-hidden
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute top-1 right-1 text-primary"
        >
          <Check className="h-4 w-4" />
        </m.span>
      )}
    </m.button>
  );
}

interface CategoryPickerProps {
  label: string;
  categories: readonly CategoryResponse[];
  value: string | null;
  onChange: (categoryId: string) => void;
  error?: string;
  /** Keeps the label for screen readers only, where a line above already says it. */
  hideLabel?: boolean;
}

/** A grid of `CategoryTile`s, 4 per row; the caller orders them (UI.md 5.3, Spec Rule 4). */
export function CategoryPicker({
  label,
  categories,
  value,
  onChange,
  error,
  hideLabel,
}: CategoryPickerProps) {
  const errorId = React.useId();
  return (
    <fieldset
      aria-describedby={error ? errorId : undefined}
      className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0"
    >
      <legend className={cn("mb-1.5 text-label font-medium text-text", hideLabel && "sr-only")}>
        {label}
      </legend>
      <div className="grid grid-cols-4 gap-2">
        {categories.map((category) => (
          <CategoryTile
            key={category.id}
            category={category}
            selected={category.id === value}
            onSelect={() => onChange(category.id)}
          />
        ))}
      </div>
      {error && (
        <p id={errorId} role="alert" className="text-caption text-alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
