import { z } from "zod";
import {
  calendarDateSchema,
  categoryIdSchema,
  iconColourSchema,
  iconNameSchema,
  monthSchema,
  VALIDATION_MESSAGES,
} from "./common.js";

/** How many months the trend chart may show (DESIGN 6.5). */
export const TREND_MONTHS = { default: 6, max: 12 } as const;

/** Reports include Lending transactions unless `includeLending=false` (FR-8.15, FR-9.22). */
const includeLendingSchema = z
  .enum(["true", "false"], { error: VALIDATION_MESSAGES.invalid })
  .default("true")
  .transform((value) => value === "true");

/** A total in paise; totals may pass the single-amount limit (Spec Rule 9). */
const totalPaiseSchema = z.number().int().min(0).brand<"Paise">();
/** An amount that may be negative, such as left over or a change (Spec Rule 9). */
const signedPaiseSchema = z.number().int().brand<"Paise">();

export const reportsSummaryQuerySchema = z
  .object({ month: monthSchema, includeLending: includeLendingSchema })
  .strict();

export const reportsComparisonQuerySchema = reportsSummaryQuerySchema;

export const reportsTrendQuerySchema = z
  .object({
    months: z.coerce
      .number({ error: VALIDATION_MESSAGES.invalid })
      .int({ error: VALIDATION_MESSAGES.invalid })
      .min(1, { error: VALIDATION_MESSAGES.invalid })
      .max(TREND_MONTHS.max, { error: VALIDATION_MESSAGES.invalid })
      .default(TREND_MONTHS.default),
    includeLending: includeLendingSchema,
  })
  .strict();

const categoryLabel = {
  categoryId: categoryIdSchema,
  name: z.string(),
  icon: iconNameSchema,
  colour: iconColourSchema,
};

/**
 * `GET /reports/summary`: the month's spent, income and left over, spending per category with
 * whole-percent shares (FR-5.11, FR-5.12, FR-9.24), and the months the picker may show (FR-5.13).
 */
export const reportsSummaryResponseSchema = z.object({
  month: monthSchema,
  firstMonth: monthSchema,
  lastMonth: monthSchema,
  spent: totalPaiseSchema,
  income: totalPaiseSchema,
  leftOver: signedPaiseSchema,
  categories: z.array(
    z.object({
      ...categoryLabel,
      spent: totalPaiseSchema,
      share: z.number().int().min(0).max(100),
    }),
  ),
});

/** `GET /reports/trend`: spending per month, oldest first, ending this month (FR-5.15). */
export const reportsTrendResponseSchema = z.object({
  months: z.array(z.object({ month: monthSchema, spent: totalPaiseSchema })),
});

const dateRangeSchema = z.object({ from: calendarDateSchema, to: calendarDateSchema });

/** `GET /reports/comparison`: per-category spending against the month before (FR-5.16). */
export const reportsComparisonResponseSchema = z.object({
  month: monthSchema,
  current: dateRangeSchema,
  previous: dateRangeSchema,
  categories: z.array(
    z.object({
      ...categoryLabel,
      spent: totalPaiseSchema,
      previousSpent: totalPaiseSchema,
      change: signedPaiseSchema,
    }),
  ),
});

export type ReportsSummaryQuery = z.infer<typeof reportsSummaryQuerySchema>;
export type ReportsComparisonQuery = z.infer<typeof reportsComparisonQuerySchema>;
export type ReportsTrendQuery = z.infer<typeof reportsTrendQuerySchema>;
export type ReportsSummaryResponse = z.infer<typeof reportsSummaryResponseSchema>;
export type ReportsTrendResponse = z.infer<typeof reportsTrendResponseSchema>;
export type ReportsComparisonResponse = z.infer<typeof reportsComparisonResponseSchema>;
