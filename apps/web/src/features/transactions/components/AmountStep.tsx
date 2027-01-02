import { formatRupees } from "@money-manager/shared/money";
import type { RefObject } from "react";
import { Controller } from "react-hook-form";
import { AmountKeypad } from "@/components/AmountKeypad.js";
import { MoneyInput, type MoneyInputHandle } from "@/components/MoneyInput.js";
import { Button } from "@/components/ui/button.js";
import { cn } from "@/lib/utils.js";
import type { TransactionForm } from "./TransactionFields.js";

interface AmountStepProps {
  form: TransactionForm;
  amountRef: RefObject<MoneyInputHandle | null>;
  hasAmount: boolean;
  disabled: boolean;
  /** A phone's page has the keypad and Next in its dark part; a laptop types. */
  withKeypad: boolean;
  onNext: () => void;
}

/** "How much?" and the amount, the biggest thing on the screen (UI.md 3.2). */
export function AmountStep(props: AmountStepProps) {
  const { form, amountRef, hasAmount, disabled, withKeypad, onNext } = props;
  const amount = form.watch("amount");
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (hasAmount) onNext();
      }}
      className={cn(withKeypad && "flex min-h-0 grow flex-col overflow-y-auto overscroll-contain")}
    >
      <div className={cn(withKeypad && "my-auto shrink-0 px-4 py-4")}>
        <Controller
          control={form.control}
          name="amount"
          render={({ field }) => (
            <MoneyInput
              ref={amountRef}
              label="How much?"
              size="hero"
              ownKeypad={withKeypad}
              autoFocus
              value={field.value}
              onChange={field.onChange}
              error={form.formState.errors.amount?.message}
              disabled={disabled}
            />
          )}
        />
      </div>
      {withKeypad && (
        <div className="flex shrink-0 flex-col gap-2 rounded-t-[var(--radius-sheet)] px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] on-panel">
          {/* The keys aren't the field, so a screen reader needs to be told what they typed. */}
          <p aria-live="polite" className="sr-only">
            {amount !== null && formatRupees(amount)}
          </p>
          <AmountKeypad onPress={(key) => amountRef.current?.press(key)} />
          <Button type="submit" size="lg" disabled={!hasAmount}>
            Next
          </Button>
        </div>
      )}
    </form>
  );
}
