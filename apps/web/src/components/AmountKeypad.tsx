import { Delete } from "lucide-react";
import { AMOUNT_KEYS, type AmountKey } from "./amount-keys.js";

const NAMES: Partial<Record<AmountKey, string>> = {
  ".": "Decimal point",
  delete: "Delete digit",
};

/** The app's own number keys for an amount, in the dark part of a phone's page (UI.md 5.3). */
export function AmountKeypad({ onPress }: { onPress: (key: AmountKey) => void }) {
  return (
    <fieldset aria-label="Keypad" className="m-0 grid min-w-0 grid-cols-3 border-0 p-0">
      {AMOUNT_KEYS.map((key) => (
        <button
          key={key}
          type="button"
          aria-label={NAMES[key]}
          // The amount keeps the focus, so a keyboard can go on typing.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => onPress(key)}
          className="flex h-15 touch-manipulation select-none items-center justify-center rounded-[var(--radius-md)] text-title text-text hover:bg-surface active:bg-surface"
        >
          {key === "delete" ? <Delete className="icon-nav" aria-hidden /> : key}
        </button>
      ))}
    </fieldset>
  );
}
