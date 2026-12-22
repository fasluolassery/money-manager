import type {
  CreateGoalBody,
  DeletedGoalResponse,
  GoalListQuery,
  GoalResponse,
  Id,
  UpdateGoalBody,
} from "@money-manager/shared";
import { createContributionActions } from "./goal-contributions.js";
import {
  assertDeadlineNotInPast,
  buildGoalChanges,
  buildNewGoal,
  toGoalResponse,
} from "./goal-records.domain.js";
import { type GoalsServiceDeps, loadGoal, todayFor } from "./goals.context.js";

export type GoalsService = ReturnType<typeof createGoalsService>;
export type { GoalsServiceDeps } from "./goals.context.js";

/** Adds a goal (FR-6.1); a retried `idempotencyKey` returns the first one (DESIGN 6.4). */
async function createGoal(deps: GoalsServiceDeps, userId: string, body: CreateGoalBody) {
  const { goalsRepository, clock } = deps;
  const today = await todayFor(deps, userId);
  if (body.idempotencyKey !== undefined) {
    const saved = await goalsRepository.findByIdempotencyKey(userId, body.idempotencyKey);
    if (saved !== null) return { goal: toGoalResponse(saved, today), created: false };
  }
  assertDeadlineNotInPast(body.deadline, today);
  const result = await goalsRepository.insertGoal(buildNewGoal(userId, body, clock.now()));
  return { goal: toGoalResponse(result.goal, today), created: result.created };
}

/**
 * Edits a goal, completed or not (FR-6.11). A new target can complete it or make it active again
 * (FR-6.9, FR-6.11); a new deadline can't be in the past (FR-9.4).
 */
async function updateGoal(deps: GoalsServiceDeps, userId: string, id: Id, body: UpdateGoalBody) {
  const today = await todayFor(deps, userId);
  const goal = await loadGoal(deps, userId, id);
  assertDeadlineNotInPast(body.deadline, today);
  const changes = buildGoalChanges(goal, body, deps.clock.now());
  return toGoalResponse(await deps.goalsRepository.updateGoal(goal, body.version, changes), today);
}

/**
 * Savings goals (Spec Rule 6, DESIGN 6.5). Every function takes the signed-in `userId` first; it
 * comes from the session, never from the request (DESIGN 4.5). Goals make no transactions
 * (FR-6.3), so every write is one document.
 */
export function createGoalsService(deps: GoalsServiceDeps) {
  const { goalsRepository } = deps;
  return {
    ...createContributionActions(deps),
    async listGoals(userId: string, query: GoalListQuery): Promise<GoalResponse[]> {
      const today = await todayFor(deps, userId);
      const completed = query.status === undefined ? undefined : query.status === "completed";
      return (await goalsRepository.list(userId, completed)).map((g) => toGoalResponse(g, today));
    },
    async getGoal(userId: string, id: Id): Promise<GoalResponse> {
      const today = await todayFor(deps, userId);
      return toGoalResponse(await loadGoal(deps, userId, id), today);
    },
    createGoal: (userId: string, body: CreateGoalBody) => createGoal(deps, userId, body),
    updateGoal: (userId: string, id: Id, body: UpdateGoalBody) =>
      updateGoal(deps, userId, id, body),
    /** Deletes a goal and its contributions for good (FR-6.12, FR-9.28). */
    async deleteGoal(userId: string, id: Id, version: number): Promise<DeletedGoalResponse> {
      const goal = await loadGoal(deps, userId, id);
      await goalsRepository.deleteGoal(goal, version);
      return { id };
    },
  };
}
