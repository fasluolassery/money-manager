import { formatRupees } from "@money-manager/shared";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import type { MoneyInputHandle } from "@/components/MoneyInput.js";
import { DialogPageBar } from "@/components/ui/dialog.js";
import { useCloseOnBack } from "@/lib/close-on-back.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { useAddTransactionForm } from "../use-add-transaction-form.js";
import { AmountStep } from "./AmountStep.js";
import { AddDetails, CategoryStep } from "./CategoryStep.js";
import { TypeField } from "./TransactionFields.js";

type Add = ReturnType<typeof useAddTransactionForm>;

function TypeSwitch({ add, className }: { add: Add; className?: string }) {
  return (
    <TypeField
      hideLabel
      value={add.form.watch("type")}
      onChange={add.changeType}
      disabled={add.isSaving}
      className={className}
    />
  );
}

/** The top of both steps on a phone: Close or Back, and Expense or Income in the middle. */
function StepBar({ add, onBack }: { add: Add; onBack?: () => void }) {
  return (
    <DialogPageBar button={onBack === undefined ? "Close" : "Back"} onBack={onBack}>
      <TypeSwitch add={add} className="min-w-0 grow" />
      <span className="w-11 shrink-0" />
    </DialogPageBar>
  );
}

/** A phone's second step: what was typed, the details, and the categories (UI.md 3.2). */
function CategoryPage({ add, onBack }: { add: Add; onBack: () => void }) {
  const { form, today, isSaving, saveWithCategory } = add;
  const question = useRef<HTMLHeadingElement>(null);
  useEffect(() => question.current?.focus({ preventScroll: true }), []);
  const amount = form.watch("amount");
  const shown = amount === null ? "" : formatRupees(amount);
  return (
    <>
      <StepBar add={add} onBack={onBack} />
      <div className="flex min-h-0 grow flex-col gap-5 overflow-y-auto overscroll-contain px-4 pt-1 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex shrink-0 flex-col gap-3 rounded-[var(--radius-lg)] bg-surface p-4">
          <button
            type="button"
            aria-label={`Change amount, ${shown}`}
            onClick={onBack}
            className="@container rounded-[var(--radius-md)]"
          >
            <span
              className="text-display-fit tabular-nums"
              style={{ "--characters": shown.length } as CSSProperties}
            >
              {shown}
            </span>
          </button>
          <AddDetails form={form} today={today} disabled={isSaving} />
        </div>
        <CategoryStep
          form={form}
          type={form.watch("type")}
          isSaving={isSaving}
          questionRef={question}
          onChoose={saveWithCategory}
        />
      </div>
    </>
  );
}

function PhoneSteps({ add }: { add: Add }) {
  const [step, setStep] = useState<"amount" | "category">("amount");
  const amountRef = useRef<MoneyInputHandle>(null);
  const { form, hasAmount, isSaving } = add;
  const amountError = form.formState.errors.amount;
  useEffect(() => {
    if (amountError !== undefined) setStep("amount");
  }, [amountError]);

  // What is being saved can't be changed on the way.
  const back = () => {
    if (!isSaving) setStep("amount");
  };
  useCloseOnBack(step === "category", back);

  if (step === "category") return <CategoryPage add={add} onBack={back} />;
  return (
    <>
      <StepBar add={add} />
      <AmountStep
        form={form}
        amountRef={amountRef}
        hasAmount={hasAmount}
        disabled={isSaving}
        withKeypad
        onNext={() => setStep("category")}
      />
    </>
  );
}

/** A laptop's window: type the amount, then click a category. */
function AddWindow({ add }: { add: Add }) {
  const amountRef = useRef<MoneyInputHandle>(null);
  const categories = useRef<HTMLDivElement>(null);
  const { form, today, hasAmount, isSaving } = add;

  function choose(categoryId: string) {
    if (hasAmount) return add.saveWithCategory(categoryId);
    form.setError("amount", { message: "Enter an amount first" });
    amountRef.current?.focus();
  }

  return (
    <div className="flex flex-col gap-5">
      <TypeSwitch add={add} />
      <AmountStep
        form={form}
        amountRef={amountRef}
        hasAmount={hasAmount}
        disabled={isSaving}
        withKeypad={false}
        onNext={() => categories.current?.querySelector("button")?.focus()}
      />
      <AddDetails form={form} today={today} disabled={isSaving} />
      <CategoryStep
        form={form}
        type={form.watch("type")}
        isSaving={isSaving}
        listRef={categories}
        onChoose={choose}
      />
    </div>
  );
}

/**
 * Adding an expense or income (UI.md 2.1): on a phone the amount on the app's own keypad, Next,
 * and a tap on a category, which saves (FR-4.9); on a laptop all of it in one window.
 */
export function AddFlow({ onSaved }: { onSaved: () => void }) {
  const isLaptop = useMediaQuery("(min-width: 768px)");
  const add = useAddTransactionForm({ onSaved });
  return isLaptop ? <AddWindow add={add} /> : <PhoneSteps add={add} />;
}
