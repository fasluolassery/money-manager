import { z } from "zod";
import { type CalendarDate, isCalendarDate, isMonth, isTimezone, type Month } from "../dates.js";
import { isExactlyOneEmoji } from "../emoji.js";
import { ICON_COLOURS, ICON_NAMES } from "../icons.js";
import { MAX_AMOUNT_PAISE } from "../money.js";

/** Text limits from Spec Rule 9 (FR-9.5). */
export const TEXT_LIMITS = {
  categoryName: 40,
  billName: 60,
  goalName: 60,
  person: 60,
  payee: 100,
  note: 500,
} as const;

const buildTextMessages = (label: string, max: number) => ({
  empty: `${label} can't be empty`,
  tooLong: `${label} can be up to ${max} characters`,
});

/** Every message a shared schema can produce (DESIGN 9.6). */
export const VALIDATION_MESSAGES = {
  invalid: "This value isn't valid",
  amountMissing: "Enter an amount",
  amountNotWhole: "Amount must be a whole number of paise",
  amountTooSmall: "Amount must be more than ₹0",
  amountTooLarge: "Amount can be at most ₹1,00,00,000",
  openingBalanceTooLow: "Opening balance can't be below −₹1,00,00,000",
  openingBalanceTooHigh: "Opening balance can be at most ₹1,00,00,000",
  date: "Enter a valid date",
  dateInFuture: "Date can't be in the future",
  dateInPast: "Date can't be in the past",
  deadlineInPast: "Deadline can't be in the past",
  month: "Enter a valid month",
  billCategoryRequired: "Choose an expense category for this bill",
  monthOutOfRange: "Choose a month from your first month with data up to this month",
  dueDateBeforeDate: "Due date can't be before the date",
  dateRangeOrder: "The end date can't be before the start date",
  timezone: "Choose a valid timezone",
  categoryName: buildTextMessages("Category name", TEXT_LIMITS.categoryName),
  billName: buildTextMessages("Bill name", TEXT_LIMITS.billName),
  goalName: buildTextMessages("Goal name", TEXT_LIMITS.goalName),
  person: buildTextMessages("Name", TEXT_LIMITS.person),
  payee: buildTextMessages("Payee", TEXT_LIMITS.payee),
  note: buildTextMessages("Note", TEXT_LIMITS.note),
  emoji: "Choose one emoji",
  icon: "Choose an icon from the list",
  colour: "Choose a colour from the list",
  idempotencyKey: "Retry key must be a UUID",
  cursor: "This page link isn't valid. Reload the list.",
  deleteAccountPhrase: "Type 'delete my account' to confirm",
} as const;

const M = VALIDATION_MESSAGES;

// Any rule without its own message falls back to ours, never Zod's text (DESIGN 9.6).
z.config({ customError: () => M.invalid });

const wholePaiseSchema = () =>
  z.number({ error: M.amountMissing }).int({ error: M.amountNotWhole });

/** A positive amount in paise, at most ₹1,00,00,000 (FR-9.2). */
export const amountSchema = wholePaiseSchema()
  .min(1, { error: M.amountTooSmall })
  .max(MAX_AMOUNT_PAISE, { error: M.amountTooLarge })
  .brand<"Paise">();

/** The opening balance may be zero or negative, down to −₹1,00,00,000 (FR-9.2). */
export const openingBalanceSchema = wholePaiseSchema()
  .min(-MAX_AMOUNT_PAISE, { error: M.openingBalanceTooLow })
  .max(MAX_AMOUNT_PAISE, { error: M.openingBalanceTooHigh })
  .brand<"Paise">();

// `.meta` describes these custom checks in the OpenAPI document (DESIGN 6.8).
export const calendarDateSchema = z
  .custom<CalendarDate>(isCalendarDate, { error: M.date })
  .meta({ type: "string", format: "date", description: "YYYY-MM-DD" });
export const monthSchema = z.custom<Month>(isMonth, { error: M.month });
export const timezoneSchema = z
  .custom<string>(isTimezone, { error: M.timezone })
  .meta({ type: "string", description: "IANA timezone, e.g. Asia/Kolkata" });

/** Money-event dates can't be after today in the user's timezone (FR-9.3). */
export const dateNotInFutureSchema = (today: CalendarDate) =>
  calendarDateSchema.refine((date) => date <= today, { error: M.dateInFuture });

/** Deadlines can't be before today in the user's timezone when set (FR-9.4). */
export const dateNotInPastSchema = (today: CalendarDate) =>
  calendarDateSchema.refine((date) => date >= today, { error: M.dateInPast });

const cleanTextSchema = () => z.string().trim().normalize("NFC");

const requiredTextSchema = (max: number, messages: { empty: string; tooLong: string }) =>
  cleanTextSchema().min(1, { error: messages.empty }).max(max, { error: messages.tooLong });

// Empty optional text is stored as null, never "" (DESIGN 5.1).
const optionalTextSchema = (max: number, messages: { tooLong: string }) =>
  cleanTextSchema()
    .max(max, { error: messages.tooLong })
    .transform((text) => text || null)
    .nullable();

/** One of our own icons, and one of its colours (FR-5.3, UI.md 4.6). */
export const iconNameSchema = z.enum(ICON_NAMES, { error: M.icon });
export const iconColourSchema = z.enum(ICON_COLOURS, { error: M.colour });

/** Exactly one emoji: a goal's icon (FR-6.1). */
export const emojiSchema = z
  .string({ error: M.emoji })
  .trim()
  .refine(isExactlyOneEmoji, { error: M.emoji })
  .meta({ type: "string", description: "Exactly one emoji" });

export const categoryNameSchema = requiredTextSchema(TEXT_LIMITS.categoryName, M.categoryName);
export const billNameSchema = requiredTextSchema(TEXT_LIMITS.billName, M.billName);
export const goalNameSchema = requiredTextSchema(TEXT_LIMITS.goalName, M.goalName);
export const personSchema = requiredTextSchema(TEXT_LIMITS.person, M.person);
export const payeeSchema = optionalTextSchema(TEXT_LIMITS.payee, M.payee);
export const noteSchema = optionalTextSchema(TEXT_LIMITS.note, M.note);

const objectIdSchema = () => z.string().regex(/^[0-9a-f]{24}$/i, { error: M.invalid });

export const transactionIdSchema = objectIdSchema().brand<"TransactionId">();
export const categoryIdSchema = objectIdSchema().brand<"CategoryId">();
export const billIdSchema = objectIdSchema().brand<"BillId">();
export const goalIdSchema = objectIdSchema().brand<"GoalId">();
export const lendingRecordIdSchema = objectIdSchema().brand<"LendingRecordId">();
// Better Auth decides the user id's format (SPEC Q-06, issue #16), so only presence is checked.
export const userIdSchema = z.string().min(1, { error: M.invalid }).brand<"UserId">();

export type TransactionId = z.infer<typeof transactionIdSchema>;
export type CategoryId = z.infer<typeof categoryIdSchema>;
export type BillId = z.infer<typeof billIdSchema>;
export type GoalId = z.infer<typeof goalIdSchema>;
export type LendingRecordId = z.infer<typeof lendingRecordIdSchema>;
export type UserId = z.infer<typeof userIdSchema>;

/** MongoDB ObjectId as a 24-hex string — the `id` field in every API response (DESIGN 6.6). */
export const idSchema = objectIdSchema().brand<"Id">();
export type Id = z.infer<typeof idSchema>;

/** Convert a MongoDB `_id` to the response `id` string (DESIGN 6.6). */
export function toId(objectId: { toHexString(): string } | string): Id {
  return (typeof objectId === "string" ? objectId : objectId.toHexString()) as Id;
}

/**
 * Record version for optimistic concurrency (DESIGN 4.7).
 * Required on every PATCH, DELETE and mutating POST body.
 */
export const versionSchema = z
  .number({ error: M.invalid })
  .int({ error: M.invalid })
  .min(1, { error: M.invalid });

/** The UUID a form generates once, so a retried create can't make a duplicate (DESIGN 6.4). */
export const idempotencyKeySchema = z.uuid({ error: M.idempotencyKey });

/** New documents start at version 1 (DESIGN 4.7). */
export const INITIAL_RECORD_VERSION = 1;
