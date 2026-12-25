/**
 * Closed list of API error codes and their default messages (DESIGN 6.2, 9.6).
 * Copy follows UI.md 9.2–9.3: what happened and what to do, no technical jargon.
 */

export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "STALE_RECORD",
  "PAYLOAD_TOO_LARGE",
  "RULE_VIOLATION",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
  "NETWORK_ERROR",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const ERROR_MESSAGES: Record<ErrorCode, string> = {
  VALIDATION_ERROR: "Check the highlighted fields.",
  UNAUTHENTICATED: "Sign in to continue.",
  FORBIDDEN: "You can't do that.",
  NOT_FOUND: "Couldn't find that.",
  CONFLICT: "That already exists. Try a different name.",
  STALE_RECORD: "This was changed on another device. Reload to see the latest version.",
  PAYLOAD_TOO_LARGE: "That request is too large. Try something smaller.",
  RULE_VIOLATION: "That breaks a rule. Check and try again.",
  RATE_LIMITED: "Too many requests. Wait a moment and try again.",
  INTERNAL_ERROR: "Something went wrong. Try again in a moment.",
  // Frontend only (DESIGN 6.2); kept in the catalogue so the web client shares one list.
  NETWORK_ERROR: "Couldn't save. Check your connection and try again.",
};

export type FieldError = {
  field: string;
  message: string;
};

export function isErrorCode(value: string): value is ErrorCode {
  return (ERROR_CODES as readonly string[]).includes(value);
}

/** Messages for `422 RULE_VIOLATION`: what rule was broken and what to do (DESIGN 9.1, 9.6). */
export const RULE_MESSAGES = {
  categoryNotFound: "That category doesn't exist anymore. Choose another one.",
  categoryTypeMismatch:
    "Choose an expense category for an expense, or an income category for income.",
  lendingCategoryManual: "Lending is only for lending records. Choose another category.",
  transactionNotManual: "This came from a bill or a lending record. Change it there instead.",
  transactionNotInTrash: "This transaction isn't in the Trash.",
  lendingCategoryLocked: "Lending is built in, so it can't be renamed, retyped or deleted.",
  categoryTypeLocked: "This category has transactions or bills, so its type can't change.",
  moveTargetRequired: "This category has transactions. Choose a category to move them to.",
  moveTargetSame: "Choose a different category to move the transactions to.",
  moveTargetType: "Choose a category of the same type to move the transactions to.",
  billPaused: "This bill is paused. Resume it first.",
  billNotPaused: "This bill isn't paused.",
  billDueDateClosed: "Choose a due date after the last one you paid or skipped.",
  billNothingToUndo: "This bill has no paid or skipped cycle to undo.",
  goalCompleted: "This goal is complete, so it takes no more contributions.",
  repaymentTooLarge: "A repayment can't be more than the amount left.",
  lendingAmountBelowRepaid: "The amount can't be less than what's already been repaid.",
  lendingDirectionLocked: "This record has repayments, so lent or borrowed can't change.",
} as const;

/** Messages for `409 CONFLICT` on a unique name (DESIGN 9.6). */
export const CONFLICT_MESSAGES = {
  categoryName: "You already have a category with that name.",
} as const;
