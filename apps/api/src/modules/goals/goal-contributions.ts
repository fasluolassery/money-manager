import type {
  CreateContributionBody,
  GoalResponse,
  Id,
  UpdateContributionBody,
} from "@money-manager/shared";
import { StaleRecordError } from "../../errors.js";
import { assertDateNotInFuture } from "../transactions/transactions.domain.js";
import {
  contributionChanges,
  contributionWithKey,
  findContribution,
  toGoalResponse,
} from "./goal-records.domain.js";
import { type GoalsServiceDeps, loadGoal, todayFor } from "./goals.context.js";
import { assertAcceptsContributions } from "./goals.domain.js";

type Target = { userId: string; id: Id; version: number };

/**
 * Adds a contribution once (FR-6.2). A retry returns the goal as it is, before the version check;
 * so does one sent at the same time, which loses to the first on the version (DESIGN 6.4).
 */
async function addContribution(
  deps: GoalsServiceDeps,
  target: Target,
  body: CreateContributionBody,
) {
  const today = await todayFor(deps, target.userId);
  const alreadyAdded = async () => {
    const goal = await loadGoal(deps, target.userId, target.id);
    const found = contributionWithKey(goal, body.idempotencyKey) !== undefined;
    return found ? { goal: toGoalResponse(goal, today), created: false } : null;
  };
  const saved = await alreadyAdded();
  if (saved !== null) return saved;
  try {
    return { goal: await saveContribution(deps, target, body), created: true };
  } catch (error) {
    const first = error instanceof StaleRecordError ? await alreadyAdded() : null;
    if (first === null) throw error;
    return first;
  }
}

/**
 * Saves a contribution: dated today or earlier (FR-9.3), never to a completed goal
 * (FR-6.8); the one that reaches the target completes it. It makes no transaction (FR-6.3).
 */
async function saveContribution(
  deps: GoalsServiceDeps,
  target: Target,
  body: CreateContributionBody,
) {
  const today = await todayFor(deps, target.userId);
  const goal = await loadGoal(deps, target.userId, target.id);
  assertDateNotInFuture(body.date, today);
  assertAcceptsContributions(goal);
  const now = deps.clock.now();
  const contribution = {
    id: deps.goalsRepository.newId(),
    amount: body.amount,
    date: body.date,
    idempotencyKey: body.idempotencyKey ?? null,
  };
  const changes = contributionChanges(goal, [...goal.contributions, contribution], now);
  const updated = await deps.goalsRepository.updateGoal(goal, target.version, changes);
  return toGoalResponse(updated, today);
}

/** Fixes a contribution (FR-6.5); dropping below the target makes the goal active (FR-6.10). */
async function editContribution(
  deps: GoalsServiceDeps,
  target: Target & { contributionId: Id },
  body: UpdateContributionBody,
): Promise<GoalResponse> {
  const today = await todayFor(deps, target.userId);
  const goal = await loadGoal(deps, target.userId, target.id);
  const old = findContribution(goal, target.contributionId);
  if (body.date !== undefined) assertDateNotInFuture(body.date, today);
  const edited = { ...old, amount: body.amount ?? old.amount, date: body.date ?? old.date };
  const others = goal.contributions.filter((c) => c.id !== old.id);
  const changes = contributionChanges(goal, [...others, edited], deps.clock.now());
  return toGoalResponse(
    await deps.goalsRepository.updateGoal(goal, target.version, changes),
    today,
  );
}

/** Deletes a contribution (FR-6.5); dropping below the target makes the goal active (FR-6.10). */
async function deleteContribution(
  deps: GoalsServiceDeps,
  target: Target & { contributionId: Id },
): Promise<GoalResponse> {
  const today = await todayFor(deps, target.userId);
  const goal = await loadGoal(deps, target.userId, target.id);
  const old = findContribution(goal, target.contributionId);
  const others = goal.contributions.filter((c) => c.id !== old.id);
  const changes = contributionChanges(goal, others, deps.clock.now());
  return toGoalResponse(
    await deps.goalsRepository.updateGoal(goal, target.version, changes),
    today,
  );
}

/**
 * Contributions (Spec Rule 6, DESIGN 6.5). Each change sends the goal's `version`, because it
 * changes the goal (DESIGN 4.7), and answers with the goal as it is afterwards.
 */
export function createContributionActions(deps: GoalsServiceDeps) {
  return {
    addContribution: (userId: string, id: Id, body: CreateContributionBody) =>
      addContribution(deps, { userId, id, version: body.version }, body),
    editContribution: (
      userId: string,
      ids: { id: Id; contributionId: Id },
      body: UpdateContributionBody,
    ) => editContribution(deps, { userId, ...ids, version: body.version }, body),
    deleteContribution: (userId: string, ids: { id: Id; contributionId: Id }, version: number) =>
      deleteContribution(deps, { userId, ...ids, version }),
  };
}
