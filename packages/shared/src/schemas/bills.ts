import { z } from "zod";
import { CURRENCY } from "../money.js";
import {
  amountSchema,
  billNameSchema,
  calendarDateSchema,
  categoryIdSchema,
  idempotencyKeySchema,
  idSchema,
  noteSchema,
  versionSchema,
} from "./common.js";

/** How often a bill repeats (FR-7.2). */
export const BILL_FREQUENCIES = ["monthly", "quarterly"] as const;
export const billFrequencySchema = z.enum(BILL_FREQUENCIES);
export type BillFrequency = z.infer<typeof billFrequencySchema>;

/** Where a bill stands today (FR-7.8, FR-7.9, FR-7.16). */
export const BILL_STATUSES = ["paused", "overdue", "upcoming", "later"] as const;
export type BillStatus = (typeof BILL_STATUSES)[number];

/** `POST /bills` body (FR-7.1). No category means Bills; the first due date sets the day (FR-7.3). */
export const createBillBodySchema = z
  .object({
    name: billNameSchema,
    amount: amountSchema,
    categoryId: categoryIdSchema.optional(),
    frequency: billFrequencySchema.default("monthly"),
    nextDueDate: calendarDateSchema,
    note: noteSchema.optional(),
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict();

/** `PATCH /bills/:id` body: `version` and the fields that change; a new date sets the day (FR-7.6). */
export const updateBillBodySchema = z
  .object({
    version: versionSchema,
    name: billNameSchema.optional(),
    amount: amountSchema.optional(),
    categoryId: categoryIdSchema.optional(),
    frequency: billFrequencySchema.optional(),
    nextDueDate: calendarDateSchema.optional(),
    note: noteSchema.optional(),
  })
  .strict();

/** `DELETE /bills/:id`, `POST /bills/:id/skip`, `/undo` and `/pause` body (DESIGN 4.7). */
export const billVersionBodySchema = z.object({ version: versionSchema }).strict();

/** `POST /bills/:id/pay` body: the amount, pre-filled from the bill but changeable (FR-7.12). */
export const payBillBodySchema = z
  .object({ version: versionSchema, amount: amountSchema })
  .strict();

/** `POST /bills/:id/resume` body: the next due date I choose, which sets the day (FR-7.16). */
export const resumeBillBodySchema = z
  .object({ version: versionSchema, nextDueDate: calendarDateSchema })
  .strict();
export const billParamsSchema = z.object({ id: idSchema }).strict();

/** One bill as the API returns it, with its status today (DESIGN 6.6): no `userId` or `_id`. */
export const billResponseSchema = z.object({
  id: idSchema,
  name: z.string(),
  amount: amountSchema,
  currency: z.literal(CURRENCY),
  categoryId: categoryIdSchema,
  frequency: billFrequencySchema,
  dueDay: z.number().int().min(1).max(31),
  nextDueDate: calendarDateSchema,
  paused: z.boolean(),
  note: z.string().nullable(),
  status: z.enum(BILL_STATUSES),
  version: versionSchema,
});

/** One closed cycle: paid with an amount and a transaction, or skipped (FR-7.18). */
export const billCycleResponseSchema = z.object({
  id: idSchema,
  dueDate: calendarDateSchema,
  status: z.enum(["paid", "skipped"]),
  amount: amountSchema.nullable(),
  transactionId: idSchema.nullable(),
});

/** `GET /bills/:id`: the bill and its cycle history, newest first (FR-7.18). */
export const billDetailResponseSchema = billResponseSchema.extend({
  cycles: z.array(billCycleResponseSchema),
});

export const billListResponseSchema = z.array(billResponseSchema);
export const deletedBillResponseSchema = z.object({ id: idSchema });

export type CreateBillBody = z.infer<typeof createBillBodySchema>;
export type UpdateBillBody = z.infer<typeof updateBillBodySchema>;
export type PayBillBody = z.infer<typeof payBillBodySchema>;
export type ResumeBillBody = z.infer<typeof resumeBillBodySchema>;
export type BillResponse = z.infer<typeof billResponseSchema>;
export type BillCycleResponse = z.infer<typeof billCycleResponseSchema>;
export type BillDetailResponse = z.infer<typeof billDetailResponseSchema>;
export type DeletedBillResponse = z.infer<typeof deletedBillResponseSchema>;
