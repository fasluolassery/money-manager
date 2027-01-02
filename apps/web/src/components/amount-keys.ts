import { parseRupees } from "@money-manager/shared/money";

export const AMOUNT_KEYS = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  ".",
  "0",
  "delete",
] as const;

export type AmountKey = (typeof AMOUNT_KEYS)[number];

/**
 * What a key of the app's own keypad makes of the typed amount, which has no commas (UI.md 5.3).
 * A key that would give a third decimal or more than ₹1,00,00,000 does nothing (FR-4.10).
 */
export function pressKey(typed: string, key: AmountKey): string {
  if (key === "delete") return typed.slice(0, -1);
  const start = typed === "0" && key !== "." ? "" : typed;
  const next = start === "" && key === "." ? "0." : start + key;
  // "5." is on its way to being an amount.
  return parseRupees(next.replace(/^(\d+)\.$/, "$1")) === null ? typed : next;
}
