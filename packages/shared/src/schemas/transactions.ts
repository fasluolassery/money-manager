import { z } from "zod";
import { CURRENCY } from "../money.js";
import {
  amountSchema,
  calendarDateSchema,
  categoryIdSchema,
  idempotencyKeySchema,
  idSchema,
  noteSchema,
  payeeSchema,
  TEXT_LIMITS,
  VALIDATION_MESSAGES,
  versionSchema,
} from "./common.js";

/** Expense or income (FR-4.2); transfers are out of scope (Spec Rule 17). */
export const TRANSACTION_TYPES = ["expense", "income"] as const;
export const transactionTypeSchema = z.enum(TRANSACTION_TYPES);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

/** Where a transaction came from (Spec Rule 9, Entities). Only manual ones are edited directly. */
export const TRANSACTION_SOURCE_KINDS = ["manual", "bill", "lending"] as const;
export const transactionSourceKindSchema = z.enum(TRANSACTION_SOURCE_KINDS);
export type TransactionSourceKind = z.infer<typeof transactionSourceKindSchema>;

/** Cursor pagination limits for the transaction list (DESIGN 6.3). */
export const TRANSACTION_PAGE_SIZE = { default: 50, max: 100 } as const;

/**
 * `POST /transactions` body (FR-4.5, FR-4.10–FR-4.12). "Not in the future" needs the user's
 * timezone, so the API checks the date against today there (FR-4.11, FR-9.3).
 */
export const createTransactionBodySchema = z
  .object({
    type: transactionTypeSchema,
    amount: amountSchema,
    categoryId: categoryIdSchema,
    date: calendarDateSchema,
    payee: payeeSchema.optional(),
    note: noteSchema.optional(),
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict();

/**
 * `PATCH /transactions/:id` body: the record's `version` and the fields that change (DESIGN 4.7).
 * Switching the type also needs a category of the new type, checked by the API (FR-4.4).
 */
export const updateTransactionBodySchema = z
  .object({
    version: versionSchema,
    type: transactionTypeSchema.optional(),
    amount: amountSchema.optional(),
    categoryId: categoryIdSchema.optional(),
    date: calendarDateSchema.optional(),
    payee: payeeSchema.optional(),
    note: noteSchema.optional(),
  })
  .strict();

/** Body of the Trash actions: delete, restore and delete permanently all send `version` (DESIGN 4.7). */
export const transactionVersionBodySchema = z.object({ version: versionSchema }).strict();

export const transactionParamsSchema = z.object({ id: idSchema }).strict();

const pageFields = {
  limit: z.coerce
    .number({ error: VALIDATION_MESSAGES.invalid })
    .int({ error: VALIDATION_MESSAGES.invalid })
    .min(1, { error: VALIDATION_MESSAGES.invalid })
    .max(TRANSACTION_PAGE_SIZE.max, { error: VALIDATION_MESSAGES.invalid })
    .default(TRANSACTION_PAGE_SIZE.default),
  cursor: z.string().min(1, { error: VALIDATION_MESSAGES.cursor }).optional(),
};

/** The Trash's query: page size and the opaque cursor from the previous page (DESIGN 6.3). */
export const listTransactionsQuerySchema = z.object(pageFields).strict();

/** The longest search the list takes; a note is 500 characters, so a match fits in one. */
export const TRANSACTION_SEARCH_MAX = 100;

/**
 * The list's filters (FR-5.10): a date range (either end optional, both inclusive), one category,
 * and `q`, a case-insensitive piece of the note or payee, matched as plain text.
 */
export const transactionFilterFields = {
  from: calendarDateSchema.optional(),
  to: calendarDateSchema.optional(),
  categoryId: categoryIdSchema.optional(),
  q: z.string().trim().min(1).max(TRANSACTION_SEARCH_MAX).optional(),
};

/** `GET /transactions` query: the page, then the filters (FR-5.10, DESIGN 6.3). */
export const listTransactionFiltersQuerySchema = z
  .object({ ...pageFields, ...transactionFilterFields })
  .strict()
  .superRefine((query, ctx) => {
    if (query.from !== undefined && query.to !== undefined && query.to < query.from) {
      ctx.addIssue({ code: "custom", path: ["to"], message: VALIDATION_MESSAGES.dateRangeOrder });
    }
  });

/** `GET /transactions/payees` query: what has been typed in the payee field so far (FR-4.13). */
export const payeeSuggestionsQuerySchema = z
  .object({
    q: z
      .string({ error: VALIDATION_MESSAGES.invalid })
      .trim()
      .min(1, { error: VALIDATION_MESSAGES.invalid })
      .max(TEXT_LIMITS.payee, { error: VALIDATION_MESSAGES.payee.tooLong }),
  })
  .strict();

/** Payees used before that start with the typed text, most recently used first (FR-4.13). */
export const payeeSuggestionsResponseSchema = z.object({ payees: z.array(z.string()) });

/** One transaction as the API returns it (DESIGN 6.6): no `userId`, `idempotencyKey` or `_id`. */
export const transactionResponseSchema = z.object({
  id: idSchema,
  type: transactionTypeSchema,
  amount: amountSchema,
  currency: z.literal(CURRENCY),
  categoryId: categoryIdSchema,
  date: calendarDateSchema,
  payee: z.string().nullable(),
  note: z.string().nullable(),
  /** Where it came from; a lending one names its record, so the list can open it (UI.md 2.1). */
  source: z.object({ kind: transactionSourceKindSchema, recordId: idSchema.optional() }),
  version: versionSchema,
});

/** A page of transactions; `nextCursor` is null on the last page (DESIGN 6.3). */
export const transactionListResponseSchema = z.object({
  items: z.array(transactionResponseSchema),
  nextCursor: z.string().nullable(),
});

/** A transaction in the Trash, with when it was moved there (FR-9.25). */
export const trashedTransactionResponseSchema = transactionResponseSchema.extend({
  deletedAt: z.iso.datetime(),
});

/** A page of the Trash, newest deletion first; `nextCursor` is null on the last page (DESIGN 6.3). */
export const trashListResponseSchema = z.object({
  items: z.array(trashedTransactionResponseSchema),
  nextCursor: z.string().nullable(),
});

/** What a permanent delete returns: the id that's gone (FR-9.26). */
export const deletedTransactionResponseSchema = z.object({ id: idSchema });

export type CreateTransactionBody = z.infer<typeof createTransactionBodySchema>;
export type UpdateTransactionBody = z.infer<typeof updateTransactionBodySchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type ListTransactionFiltersQuery = z.infer<typeof listTransactionFiltersQuerySchema>;
export type TransactionFilters = Omit<ListTransactionFiltersQuery, "limit" | "cursor">;
export type PayeeSuggestionsQuery = z.infer<typeof payeeSuggestionsQuerySchema>;
export type PayeeSuggestionsResponse = z.infer<typeof payeeSuggestionsResponseSchema>;
export type TransactionResponse = z.infer<typeof transactionResponseSchema>;
export type TransactionListResponse = z.infer<typeof transactionListResponseSchema>;
export type TransactionVersionBody = z.infer<typeof transactionVersionBodySchema>;
export type TrashedTransactionResponse = z.infer<typeof trashedTransactionResponseSchema>;
export type TrashListResponse = z.infer<typeof trashListResponseSchema>;
export type DeletedTransactionResponse = z.infer<typeof deletedTransactionResponseSchema>;
