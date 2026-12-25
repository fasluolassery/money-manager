import { z } from "zod";
import { GOAL_LOOK } from "../icons.js";
import { CURRENCY } from "../money.js";
import {
  amountSchema,
  calendarDateSchema,
  goalNameSchema,
  iconColourSchema,
  iconNameSchema,
  idempotencyKeySchema,
  idSchema,
  versionSchema,
} from "./common.js";

/** Where a goal stands today (FR-6.7). */
export const GOAL_STATUSES = ["active", "overdue", "completed"] as const;
export type GoalStatus = (typeof GOAL_STATUSES)[number];

/**
 * `POST /goals` body (FR-6.1). "Deadline not in the past" needs the user's timezone, so the
 * service checks it (FR-9.4).
 */
export const createGoalBodySchema = z
  .object({
    name: goalNameSchema,
    targetAmount: amountSchema,
    deadline: calendarDateSchema.nullable().optional(),
    icon: iconNameSchema.default(GOAL_LOOK.icon),
    colour: iconColourSchema.default(GOAL_LOOK.colour),
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict();

/** `PATCH /goals/:id` body: `version` and the fields that change; `deadline: null` clears it. */
export const updateGoalBodySchema = z
  .object({
    version: versionSchema,
    name: goalNameSchema.optional(),
    targetAmount: amountSchema.optional(),
    deadline: calendarDateSchema.nullable().optional(),
    icon: iconNameSchema.optional(),
    colour: iconColourSchema.optional(),
  })
  .strict();

export const goalVersionBodySchema = z.object({ version: versionSchema }).strict();
export const goalParamsSchema = z.object({ id: idSchema }).strict();

/** `GET /goals` filter: active (overdue included) or completed (FR-6.7). */
export const goalListQuerySchema = z
  .object({ status: z.enum(["active", "completed"]).optional() })
  .strict();

/** `POST /goals/:id/contributions` body (FR-6.2); it changes the goal, so it sends its version. */
export const createContributionBodySchema = z
  .object({
    version: versionSchema,
    amount: amountSchema,
    date: calendarDateSchema,
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict();

/** `PATCH /goals/:id/contributions/:contributionId` body (FR-6.5). */
export const updateContributionBodySchema = z
  .object({
    version: versionSchema,
    amount: amountSchema.optional(),
    date: calendarDateSchema.optional(),
  })
  .strict();

export const contributionParamsSchema = z
  .object({ id: idSchema, contributionId: idSchema })
  .strict();

const totalPaiseSchema = z.number().int().min(0).brand<"Paise">();

export const contributionResponseSchema = z.object({
  id: idSchema,
  amount: amountSchema,
  date: calendarDateSchema,
});

/**
 * One goal as the API returns it (FR-6.6, DESIGN 6.6): its progress, its status today and its
 * contributions, oldest first. No `userId` or `_id`.
 */
export const goalResponseSchema = z.object({
  id: idSchema,
  name: z.string(),
  targetAmount: amountSchema,
  currency: z.literal(CURRENCY),
  deadline: calendarDateSchema.nullable(),
  icon: iconNameSchema,
  colour: iconColourSchema,
  saved: totalPaiseSchema,
  remaining: totalPaiseSchema,
  percent: z.number().int().min(0).max(100),
  status: z.enum(GOAL_STATUSES),
  completedAt: z.iso.datetime().nullable(),
  contributions: z.array(contributionResponseSchema),
  version: versionSchema,
});

export const goalListResponseSchema = z.array(goalResponseSchema);
export const deletedGoalResponseSchema = z.object({ id: idSchema });

export type CreateGoalBody = z.infer<typeof createGoalBodySchema>;
export type UpdateGoalBody = z.infer<typeof updateGoalBodySchema>;
export type GoalListQuery = z.infer<typeof goalListQuerySchema>;
export type CreateContributionBody = z.infer<typeof createContributionBodySchema>;
export type UpdateContributionBody = z.infer<typeof updateContributionBodySchema>;
export type GoalResponse = z.infer<typeof goalResponseSchema>;
export type DeletedGoalResponse = z.infer<typeof deletedGoalResponseSchema>;
