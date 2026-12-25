import {
  type CalendarDate,
  type CreateGoalBody,
  CURRENCY,
  type GoalResponse,
  type Id,
  INITIAL_RECORD_VERSION,
  type UpdateGoalBody,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import { NotFoundError, ValidationError } from "../../errors.js";
import {
  type Contribution,
  completedAtAfterContributions,
  completedAtAfterTarget,
  type Goal,
  goalStatus,
  progress,
} from "./goals.domain.js";

/** A deadline, when set, can't be before today in the user's timezone (FR-9.4). */
export function assertDeadlineNotInPast(
  deadline: CalendarDate | null | undefined,
  today: CalendarDate,
): void {
  if (deadline != null && deadline < today) {
    throw new ValidationError([{ field: "deadline", message: VALIDATION_MESSAGES.deadlineInPast }]);
  }
}

/** A new goal as `POST /goals` stores it (FR-6.1). */
export type NewGoal = Omit<Goal, "id" | "contributions"> & {
  contributions: [];
  currency: typeof CURRENCY;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function buildNewGoal(userId: string, body: CreateGoalBody, now: Date): NewGoal {
  return {
    userId,
    name: body.name,
    targetAmount: body.targetAmount,
    currency: CURRENCY,
    deadline: body.deadline ?? null,
    icon: body.icon,
    colour: body.colour,
    contributions: [],
    completedAt: null,
    idempotencyKey: body.idempotencyKey ?? null,
    createdAt: now,
    updatedAt: now,
    version: INITIAL_RECORD_VERSION,
  };
}

/** What an edit or a contribution change writes; the repository adds the version bump. */
export type GoalChanges = Partial<
  Pick<
    Goal,
    "name" | "targetAmount" | "deadline" | "icon" | "colour" | "contributions" | "completedAt"
  >
> & { updatedAt: Date };

/**
 * The fields an edit changes (FR-6.11: completed goals can be edited too). A new target can
 * complete the goal or make it active again (FR-6.9, FR-6.11).
 */
export function buildGoalChanges(goal: Goal, body: UpdateGoalBody, now: Date): GoalChanges {
  const { version: _version, ...fields } = body;
  const completedAt =
    body.targetAmount === undefined
      ? goal.completedAt
      : completedAtAfterTarget(goal, body.targetAmount, now);
  return { ...fields, completedAt, updatedAt: now };
}

/** The contribution with this id, or `404` (FR-6.5). */
export function findContribution(goal: Pick<Goal, "contributions">, id: Id): Contribution {
  const contribution = goal.contributions.find((c) => c.id === id);
  if (contribution === undefined) throw new NotFoundError();
  return contribution;
}

/** The contribution saved before with this retry key, if any (DESIGN 6.4). */
export function contributionWithKey(
  goal: Pick<Goal, "contributions">,
  key: string | undefined,
): Contribution | undefined {
  return key === undefined ? undefined : goal.contributions.find((c) => c.idempotencyKey === key);
}

/**
 * The goal's contributions after a change, oldest first, and whether it's completed now (FR-6.8,
 * FR-6.10).
 */
export function contributionChanges(
  goal: Goal,
  contributions: Contribution[],
  now: Date,
): GoalChanges {
  const sorted = [...contributions].sort((a, b) =>
    a.date < b.date ? -1 : a.date > b.date ? 1 : 0,
  );
  return {
    contributions: sorted,
    completedAt: completedAtAfterContributions(goal, sorted, now),
    updatedAt: now,
  };
}

export function toGoalResponse(goal: Goal, today: CalendarDate): GoalResponse {
  return {
    id: goal.id,
    name: goal.name,
    targetAmount: goal.targetAmount,
    currency: CURRENCY,
    deadline: goal.deadline,
    icon: goal.icon,
    colour: goal.colour,
    ...progress(goal),
    status: goalStatus(goal, today),
    completedAt: goal.completedAt?.toISOString() ?? null,
    contributions: goal.contributions.map(({ id, amount, date }) => ({ id, amount, date })),
    version: goal.version,
  };
}
