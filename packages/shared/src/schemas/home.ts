import { z } from "zod";
import { categoryIdSchema, monthSchema } from "./common.js";
import { transactionResponseSchema } from "./transactions.js";

/** How many top categories and recent transactions Home shows (Spec Rule 12, UI.md 3.1). */
export const HOME_LIMITS = { topCategories: 3, recent: 5 } as const;

const totalPaiseSchema = z.number().int().min(0).brand<"Paise">();

/**
 * `GET /home` (DESIGN 6.5): the overall balance, which may be negative (FR-9.16), and this
 * month's spent, income, top categories and newest transactions, Lending included (FR-9.22).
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
        emoji: z.string(),
        spent: totalPaiseSchema,
        share: z.number().int().min(0).max(100),
      }),
    )
    .max(HOME_LIMITS.topCategories),
  recent: z.array(transactionResponseSchema).max(HOME_LIMITS.recent),
});

export type HomeResponse = z.infer<typeof homeResponseSchema>;
