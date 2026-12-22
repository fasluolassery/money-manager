import { z } from "zod";
import { CURRENCY } from "../money.js";
import {
  amountSchema,
  calendarDateSchema,
  idempotencyKeySchema,
  idSchema,
  noteSchema,
  personSchema,
  VALIDATION_MESSAGES,
  versionSchema,
} from "./common.js";

/** Whether I lent the money (they owe me) or borrowed it (I owe them), FR-8.1. */
export const LENDING_DIRECTIONS = ["lent", "borrowed"] as const;
export const lendingDirectionSchema = z.enum(LENDING_DIRECTIONS);
export type LendingDirection = z.infer<typeof lendingDirectionSchema>;

/** Where a record stands today: open, open and past its due date, or settled (FR-8.6, FR-8.7). */
export const LENDING_STATUSES = ["open", "overdue", "settled"] as const;
export type LendingStatus = (typeof LENDING_STATUSES)[number];

/** A due date can't be before the record's own date (FR-9.4). */
const dueNotBeforeDate = (
  body: { date?: string; dueDate?: string | null },
  ctx: z.RefinementCtx,
) => {
  if (body.date !== undefined && body.dueDate && body.dueDate < body.date) {
    ctx.addIssue({
      code: "custom",
      path: ["dueDate"],
      message: VALIDATION_MESSAGES.dueDateBeforeDate,
    });
  }
};

/**
 * `POST /lending` body (FR-8.1): direction defaults to lent. "Not in the future" for the date
 * needs the user's timezone, so the service checks it (FR-9.3).
 */
export const createLendingBodySchema = z
  .object({
    person: personSchema,
    direction: lendingDirectionSchema.default("lent"),
    amount: amountSchema,
    date: calendarDateSchema,
    dueDate: calendarDateSchema.nullable().optional(),
    note: noteSchema.optional(),
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict()
  .superRefine(dueNotBeforeDate);

/** `PATCH /lending/:id` body: `version` and the fields that change; `dueDate: null` clears it. */
export const updateLendingBodySchema = z
  .object({
    version: versionSchema,
    person: personSchema.optional(),
    direction: lendingDirectionSchema.optional(),
    amount: amountSchema.optional(),
    date: calendarDateSchema.optional(),
    dueDate: calendarDateSchema.nullable().optional(),
    note: noteSchema.optional(),
  })
  .strict()
  .superRefine(dueNotBeforeDate);

export const lendingVersionBodySchema = z.object({ version: versionSchema }).strict();
export const lendingParamsSchema = z.object({ id: idSchema }).strict();

/** `POST /lending/:id/repayments` body (FR-8.3); it changes the record, so it sends its version. */
export const createRepaymentBodySchema = z
  .object({
    version: versionSchema,
    amount: amountSchema,
    date: calendarDateSchema,
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict();

/** `PATCH /lending/:id/repayments/:repaymentId` body: the record's version and what changes. */
export const updateRepaymentBodySchema = z
  .object({
    version: versionSchema,
    amount: amountSchema.optional(),
    date: calendarDateSchema.optional(),
  })
  .strict();

export const repaymentParamsSchema = z.object({ id: idSchema, repaymentId: idSchema }).strict();

/** `GET /lending` filters (FR-8.16): by direction, and open (overdue included) or settled. */
export const lendingListQuerySchema = z
  .object({
    direction: lendingDirectionSchema.optional(),
    status: z.enum(["open", "settled"]).optional(),
  })
  .strict();

/** `GET /lending/people?q=`: names I've used before that start with `q` (FR-8.2). */
export const lendingPeopleQuerySchema = z.object({ q: z.string().trim().min(1).max(100) }).strict();
export const lendingPeopleResponseSchema = z.object({ people: z.array(z.string()) });

const totalPaiseSchema = z.number().int().min(0).brand<"Paise">();

/** One repayment (FR-8.3). */
export const repaymentResponseSchema = z.object({
  id: idSchema,
  amount: amountSchema,
  date: calendarDateSchema,
  transactionId: idSchema,
});

/**
 * One record as the API returns it (FR-8.5, DESIGN 6.6): the original amount, what's been repaid
 * and what remains, its status today, and its repayments, oldest first. No `userId` or `_id`.
 */
export const lendingResponseSchema = z.object({
  id: idSchema,
  person: z.string(),
  direction: lendingDirectionSchema,
  amount: amountSchema,
  currency: z.literal(CURRENCY),
  date: calendarDateSchema,
  dueDate: calendarDateSchema.nullable(),
  note: z.string().nullable(),
  transactionId: idSchema,
  totalRepaid: totalPaiseSchema,
  remaining: totalPaiseSchema,
  status: z.enum(LENDING_STATUSES),
  settledAt: z.iso.datetime().nullable(),
  repayments: z.array(repaymentResponseSchema),
  version: versionSchema,
});

export const lendingListResponseSchema = z.array(lendingResponseSchema);
export const deletedLendingResponseSchema = z.object({ id: idSchema });

export type CreateLendingBody = z.infer<typeof createLendingBodySchema>;
export type CreateRepaymentBody = z.infer<typeof createRepaymentBodySchema>;
export type UpdateRepaymentBody = z.infer<typeof updateRepaymentBodySchema>;
export type UpdateLendingBody = z.infer<typeof updateLendingBodySchema>;
export type LendingListQuery = z.infer<typeof lendingListQuerySchema>;
export type LendingResponse = z.infer<typeof lendingResponseSchema>;
export type RepaymentResponse = z.infer<typeof repaymentResponseSchema>;
export type DeletedLendingResponse = z.infer<typeof deletedLendingResponseSchema>;
export type LendingPeopleResponse = z.infer<typeof lendingPeopleResponseSchema>;
