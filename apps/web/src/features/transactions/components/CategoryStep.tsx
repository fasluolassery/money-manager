import type { CategoryResponse, TransactionType } from "@money-manager/shared";
import { ChevronDown, Loader2 } from "lucide-react";
import { type RefObject, useId, useState } from "react";
import { ErrorState } from "@/components/ErrorState.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { cn } from "@/lib/utils.js";
import { useCategoryOrder } from "../use-category-order.js";
import { PayeeAndNote, TransactionDate, type TransactionForm } from "./TransactionFields.js";

const QUESTIONS = { expense: "What was it for?", income: "Where did it come from?" } as const;

interface CategoryButtonProps {
  category: CategoryResponse;
  /** This one was tapped and is being saved. */
  busy: boolean;
  /** Another one is being saved. */
  waiting: boolean;
  onChoose: () => void;
}

/** One category: tapping it saves. It keeps the focus while it saves, in case that fails. */
function CategoryButton({ category, busy, waiting, onChoose }: CategoryButtonProps) {
  return (
    <button
      type="button"
      aria-disabled={busy || waiting || undefined}
      aria-busy={busy || undefined}
      onClick={onChoose}
      className={cn(
        "flex min-h-15 min-w-0 items-center gap-3 rounded-[var(--radius-lg)] bg-surface px-3 py-2 text-left text-label text-text",
        "hover:bg-surface-muted active:scale-[0.97] motion-reduce:active:scale-100 md:bg-surface-muted md:hover:bg-primary-soft",
        waiting && "opacity-50",
      )}
    >
      {busy ? (
        <span className="flex size-9 shrink-0 items-center justify-center">
          <Loader2 className="icon-content animate-spin" aria-hidden />
        </span>
      ) : (
        <IconTile icon={category.icon} colour={category.colour} />
      )}
      <span className="min-w-0 hyphens-auto break-words">{category.name}</span>
    </button>
  );
}

interface CategoryStepProps {
  form: TransactionForm;
  type: TransactionType;
  isSaving: boolean;
  /** Takes the focus when the step opens, or when Enter ends the amount. */
  questionRef?: RefObject<HTMLHeadingElement | null>;
  listRef?: RefObject<HTMLDivElement | null>;
  onChoose: (categoryId: string) => void;
}

/** The categories as large buttons, most recently used first; choosing one saves (FR-4.8, FR-4.9). */
export function CategoryStep(props: CategoryStepProps) {
  const { form, type, isSaving, questionRef, listRef, onChoose } = props;
  const questionId = useId();
  const { ordered, query } = useCategoryOrder(type);
  const chosen = form.watch("categoryId");
  const error = form.formState.errors.categoryId?.message;
  return (
    <fieldset aria-labelledby={questionId} className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
      <h3
        ref={questionRef}
        id={questionId}
        tabIndex={-1}
        className="text-center text-heading text-text outline-none"
      >
        {QUESTIONS[type]}
      </h3>
      {error !== undefined && (
        <p role="alert" className="text-center text-caption text-alert">
          {error}
        </p>
      )}
      {query.isPending && <Skeleton className="h-64 w-full" aria-label="Loading" />}
      {query.isError && <ErrorState onRetry={() => void query.refetch()} />}
      <div ref={listRef} className="grid grid-cols-2 gap-2">
        {ordered.map((category) => (
          <CategoryButton
            key={category.id}
            category={category}
            busy={isSaving && category.id === chosen}
            waiting={isSaving && category.id !== chosen}
            onChoose={() => onChoose(category.id)}
          />
        ))}
      </div>
    </fieldset>
  );
}

interface AddDetailsProps {
  form: TransactionForm;
  today: Date;
  disabled: boolean;
}

/** The date, and who was paid and a note behind one button; nobody has to touch them (FR-4.13). */
export function AddDetails({ form, today, disabled }: AddDetailsProps) {
  const [open, setOpen] = useState(false);
  const { payee, note } = form.formState.errors;
  return (
    <div className="flex flex-col gap-3">
      <TransactionDate form={form} today={today} disabled={disabled} />
      {open || payee !== undefined || note !== undefined ? (
        <PayeeAndNote form={form} disabled={disabled} payeeLabel="Paid to" />
      ) : (
        <Button
          type="button"
          variant="secondary"
          disabled={disabled}
          onClick={() => setOpen(true)}
          className="justify-between"
        >
          Paid to or note
          <ChevronDown aria-hidden className="icon-content" />
        </Button>
      )}
    </div>
  );
}
