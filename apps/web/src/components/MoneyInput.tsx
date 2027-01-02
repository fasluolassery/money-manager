import {
  formatRupeesInput,
  groupRupeesInput,
  type Paise,
  parseSignedRupees,
} from "@money-manager/shared/money";
import * as React from "react";
import { type AmountKey, pressKey } from "@/components/amount-keys.js";
import { FieldChrome, fieldAriaProps, useFieldIds } from "@/components/field-chrome.js";
import { Input } from "@/components/ui/input.js";
import { cn } from "@/lib/utils.js";

/** What a screen with its own keypad does to the field. */
export interface MoneyInputHandle {
  press: (key: AmountKey) => void;
  focus: () => void;
  blur: () => void;
}

export interface MoneyInputProps {
  ref?: React.Ref<MoneyInputHandle>;
  label: string;
  /** The amount in paise, or null while the field is empty. */
  value: Paise | null;
  onChange: (value: Paise | null) => void;
  /** Only the opening balance may be negative (Spec Rule 9). */
  allowNegative?: boolean;
  error?: string;
  disabled?: boolean;
  id?: string;
  /** `hero` is centred without a box, on the Add page and one expense (UI.md 3.2, 3.3). */
  size?: "default" | "xl" | "hero";
  /** The screen shows the app's own keypad, so the phone's keyboard stays away. */
  ownKeypad?: boolean;
  autoFocus?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
}

const UNSIGNED_TEXT = /^\d*(\.\d{0,2})?$/;
const SIGNED_TEXT = /^-?\d*(\.\d{0,2})?$/;

/** What was typed without grouping commas, or null when it can't be part of an amount. */
function cleanTyped(raw: string, allowNegative: boolean): string | null {
  const plain = raw.replaceAll(",", "").replaceAll(" ", "").replace("\u2212", "-");
  return (allowNegative ? SIGNED_TEXT : UNSIGNED_TEXT).test(plain) ? plain : null;
}

/** "5." and ".5" are partial amounts: read them as 5 and 0.5; "" and "-" are empty. */
function parseTyped(plain: string): Paise | null {
  const whole = plain.replace(/^(-?)\./, (_, sign: string) => `${sign}0.`).replace(/\.$/, "");
  return whole === "" || whole === "-" ? null : parseSignedRupees(whole);
}

const significantCount = (text: string) => text.replaceAll(",", "").length;

/** The caret position in `text` that follows `count` characters other than commas. */
function caretFor(text: string, count: number): number {
  let seen = 0;
  for (let position = 0; position < text.length; position++) {
    if (seen === count) return position;
    if (text[position] !== ",") seen++;
  }
  return text.length;
}

/** The typed text, grouped as it is typed, and the paise it stands for. */
function useMoneyText({
  value,
  onChange,
  allowNegative = false,
}: Pick<MoneyInputProps, "value" | "onChange" | "allowNegative">) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const caret = React.useRef<number | null>(null);
  const [text, setText] = React.useState(() => (value === null ? "" : formatRupeesInput(value)));

  // Show a value the form changed from outside (a reset, a refetch); never rewrite what is typed.
  React.useEffect(() => {
    const typed = cleanTyped(text, true);
    if (typed === null || parseTyped(typed) !== value) {
      setText(value === null ? "" : formatRupeesInput(value));
    }
  }, [text, value]);

  // Keep the caret where the typing was, after commas were added or removed.
  React.useLayoutEffect(() => {
    if (caret.current === null || inputRef.current === null) return;
    const position = caretFor(text, caret.current);
    inputRef.current.setSelectionRange(position, position);
    caret.current = null;
  }, [text]);

  function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const raw = event.target.value;
    const plain = cleanTyped(raw, allowNegative);
    if (plain === null) return;
    const amount = parseTyped(plain);
    if (amount === null && plain.replace("-", "") !== "") return; // beyond ±₹1,00,00,000
    caret.current = significantCount(raw.slice(0, event.target.selectionStart ?? raw.length));
    setText(groupRupeesInput(plain));
    onChange(amount);
  }

  function press(key: AmountKey) {
    const plain = pressKey(text.replaceAll(",", ""), key);
    caret.current = plain.length;
    setText(groupRupeesInput(plain));
    onChange(parseTyped(plain));
  }

  return { inputRef, text, handleChange, press };
}

/** The ₹ sign in front of the field: inside its box, or right beside a centred hero amount. */
function WithRupee({
  size,
  text,
  children,
}: {
  size: NonNullable<MoneyInputProps["size"]>;
  text: string;
  children: React.ReactNode;
}) {
  if (size === "hero") {
    const shown = text === "" ? "0" : text;
    return (
      <div className="@container w-full">
        <div
          className="flex justify-center text-amount-hero tabular-nums"
          style={{ "--characters": shown.length + 1 } as React.CSSProperties}
        >
          <span aria-hidden>₹</span>
          {/* A hidden copy of the text makes the field as wide as what it shows, and its caret. */}
          <span className="inline-grid *:col-start-1 *:row-start-1">
            <span aria-hidden className="invisible whitespace-pre pr-1">
              {shown}
            </span>
            {children}
          </span>
        </div>
      </div>
    );
  }
  return (
    <div className="relative">
      <span
        aria-hidden
        className={cn(
          "text-text-muted pointer-events-none absolute inset-y-0 left-3 flex items-center",
          size === "xl" ? "text-amount-xl" : "text-body",
        )}
      >
        ₹
      </span>
      {children}
    </div>
  );
}

const INPUT_LOOK = {
  default: "pl-8",
  xl: "h-16 pl-12 text-amount-xl",
  hero: "h-auto w-0 min-w-full border-0 bg-transparent p-0 text-amount-hero caret-primary focus-visible:ring-0",
};

/**
 * Money field (UI.md 5.3, DESIGN 8.5): ₹ prefix, number keypad on phones, Indian grouping
 * shown as you type. The form gets paise (`Paise | null`), never the text. Typing stops at
 * ₹1,00,00,000 and at 2 decimals, so every value it reports is valid.
 */
export function MoneyInput({
  ref,
  label,
  error,
  disabled,
  id,
  size = "default",
  ownKeypad = false,
  autoFocus,
  onFocus,
  onBlur,
  ...amount
}: MoneyInputProps) {
  const { fieldId } = useFieldIds(id);
  const { inputRef, text, handleChange, press } = useMoneyText(amount);
  React.useImperativeHandle(ref, () => ({
    press,
    focus: () => inputRef.current?.focus(),
    blur: () => inputRef.current?.blur(),
  }));

  return (
    <FieldChrome
      label={label}
      fieldId={fieldId}
      error={error}
      className={cn(size === "hero" && "items-center")}
    >
      <WithRupee size={size} text={text}>
        <Input
          ref={inputRef}
          id={fieldId}
          type="text"
          inputMode={ownKeypad ? "none" : "decimal"}
          autoComplete="off"
          placeholder="0"
          className={cn("tabular-nums", INPUT_LOOK[size])}
          autoFocus={autoFocus}
          onFocus={onFocus}
          onBlur={onBlur}
          disabled={disabled}
          value={text}
          onChange={handleChange}
          {...fieldAriaProps(fieldId, error, undefined)}
        />
      </WithRupee>
    </FieldChrome>
  );
}
