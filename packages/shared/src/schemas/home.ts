import { z } from "zod";
import { billResponseSchema } from "./bills.js";
import {
  calendarDateSchema,
  categoryIdSchema,
  iconColourSchema,
  iconNameSchema,
  monthSchema,
} from "./common.js";
import { lendingResponseSchema } from "./lending.js";
import { transactionResponseSchema } from "./transactions.js";

/** How many top categories and recent transactions Home shows (Spec Rule 12, UI.md 3.1). */
export const HOME_LIMITS = { topCategories: 3, periodCategories: 5, recent: 5 } as const;

const totalPaiseSchema = z.number().int().min(0).brand<"Paise">();

const categorySpentSchema = z.object({
  categoryId: categoryIdSchema,
  name: z.string(),
  icon: iconNameSchema,
  colour: iconColourSchema,
  spent: totalPaiseSchema,
  share: z.number().int().min(0).max(100),
});

const homeBarSchema = z.object({
  from: calendarDateSchema,
  to: calendarDateSchema,
  spent: totalPaiseSchema,
});

/**
 * One of Home's periods, both ends included (FR-12.3): its spending, the bars it is drawn with
 * (a day has none), its biggest categories, what the other categories add up to, and its newest
 * transactions.
 */
const homePeriodSchema = z.object({
  from: calendarDateSchema,
  to: calendarDateSchema,
  spent: totalPaiseSchema,
  bars: z.array(homeBarSchema),
  categories: z.array(categorySpentSchema).max(HOME_LIMITS.periodCategories),
  otherSpent: totalPaiseSchema,
  recent: z.array(transactionResponseSchema).max(HOME_LIMITS.recent),
});

/**
 * `GET /home` (DESIGN 6.5): the overall balance, which may be negative (FR-9.16), and this
 * month's spent, income, top categories and newest transactions, Lending included (FR-9.22),
 * the bills that are upcoming or overdue today, next due first (FR-7.8, FR-7.9), and the lending
 * records past their due date and not settled, longest overdue first (FR-8.7), and whether 30
 * days have passed since the last backup, or since signup if there's been none (FR-10.5).
 * `periods` has the spending of this month, this week and today. `hasTransactions` tells a new
 * account from one that spent nothing lately.
 */
export const homeResponseSchema = z.object({
  balance: z.number().int().brand<"Paise">(),
  month: monthSchema,
  spent: totalPaiseSchema,
  income: totalPaiseSchema,
  topCategories: z.array(categorySpentSchema).max(HOME_LIMITS.topCategories),
  recent: z.array(transactionResponseSchema).max(HOME_LIMITS.recent),
  billsDue: z.array(billResponseSchema),
  overdueLending: z.array(lendingResponseSchema),
  backupReminder: z.boolean(),
  periods: z.object({ month: homePeriodSchema, week: homePeriodSchema, day: homePeriodSchema }),
  hasTransactions: z.boolean(),
});

export type HomePeriod = z.infer<typeof homePeriodSchema>;
export type HomeResponse = z.infer<typeof homeResponseSchema>;
