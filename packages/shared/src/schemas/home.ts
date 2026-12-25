import { z } from "zod";
import { billResponseSchema } from "./bills.js";
import { categoryIdSchema, iconColourSchema, iconNameSchema, monthSchema } from "./common.js";
import { lendingResponseSchema } from "./lending.js";
import { transactionResponseSchema } from "./transactions.js";

/** How many top categories and recent transactions Home shows (Spec Rule 12, UI.md 3.1). */
export const HOME_LIMITS = { topCategories: 3, recent: 5 } as const;

const totalPaiseSchema = z.number().int().min(0).brand<"Paise">();

/**
 * `GET /home` (DESIGN 6.5): the overall balance, which may be negative (FR-9.16), and this
 * month's spent, income, top categories and newest transactions, Lending included (FR-9.22),
 * the bills that are upcoming or overdue today, next due first (FR-7.8, FR-7.9), and the lending
 * records past their due date and not settled, longest overdue first (FR-8.7), and whether 30
 * days have passed since the last backup, or since signup if there's been none (FR-10.5).
 */
export const homeResponseSchema = z.object({
  balance: z.number().int().brand<"Paise">(),
  month: monthSchema,
  spent: totalPaiseSchema,
  income: totalPaiseSchema,
  topCategories: z
    .array(
      z.object({
        categoryId: categoryIdSchema,
        name: z.string(),
        icon: iconNameSchema,
        colour: iconColourSchema,
        spent: totalPaiseSchema,
        share: z.number().int().min(0).max(100),
      }),
    )
    .max(HOME_LIMITS.topCategories),
  recent: z.array(transactionResponseSchema).max(HOME_LIMITS.recent),
  billsDue: z.array(billResponseSchema),
  overdueLending: z.array(lendingResponseSchema),
  backupReminder: z.boolean(),
});

export type HomeResponse = z.infer<typeof homeResponseSchema>;
