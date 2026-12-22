import {
  type CalendarDate,
  type Id,
  type Paise,
  progressPercent,
  RULE_MESSAGES,
  subtractPaise,
  sumPaise,
} from "@money-manager/shared";
import { RuleViolationError } from "../../errors.js";

/** One contribution, embedded in its goal (DESIGN 5.3), FR-6.2. No transaction (FR-6.3). */
export type Contribution = {
  id: Id;
  amount: Paise;
  date: CalendarDate;
  /** The retry key it was added with, so a retried add returns it (DESIGN 6.4). */
  idempotencyKey: string | null;
};

/** A savings goal as the service works with it (DESIGN 5.3), FR-6.1. */
export type Goal = {
  id: Id;
  userId: string;
  name: string;
  targetAmount: Paise;
  deadline: CalendarDate | null;
  icon: string;
  contributions: Contribution[];
  completedAt: Date | null;
  version: number;
};

/** Where a goal stands today (FR-6.7). */
export type GoalStatus = "active" | "overdue" | "completed";

type Amounts = Pick<Goal, "targetAmount" | "contributions">;

/** Everything contributed so far (FR-6.6). */
export function savedAmount(goal: Pick<Goal, "contributions">): Paise {
  return sumPaise(goal.contributions.map((contribution) => contribution.amount));
}

/**
 * Progress (FR-6.6): what's saved, what's left (never below zero, since the last contribution may
 * go past the target, FR-6.8) and the percentage reached, capped at 100.
 */
export function progress(goal: Amounts): { saved: Paise; remaining: Paise; percent: number } {
  const saved = savedAmount(goal);
  const left = subtractPaise(goal.targetAmount, saved);
  return {
    saved,
    remaining: Math.max(left, 0) as Paise,
    percent: progressPercent(saved, goal.targetAmount),
  };
}

/** Completed once the saved amount reaches the target (FR-6.7). */
export function isCompleted(goal: Amounts): boolean {
  return savedAmount(goal) >= goal.targetAmount;
}

/**
 * Where a goal stands on `today` (FR-6.7): completed once the target is reached; otherwise overdue
 * after its deadline (it stays open), or active.
 */
export function goalStatus(
  goal: Amounts & Pick<Goal, "deadline">,
  today: CalendarDate,
): GoalStatus {
  if (isCompleted(goal)) return "completed";
  return goal.deadline !== null && goal.deadline < today ? "overdue" : "active";
}

/** Completed goals take no new contributions (FR-6.8). */
export function assertAcceptsContributions(goal: Amounts): void {
  if (isCompleted(goal)) throw new RuleViolationError(RULE_MESSAGES.goalCompleted);
}

/**
 * When the goal counts as completed after a change (FR-6.8 to FR-6.11): it keeps the time it was
 * first completed, completes `now` when the saved amount reaches the target, and becomes active
 * again (null) when it drops back below.
 */
function completedAtAfterChange(goal: Amounts & Pick<Goal, "completedAt">, now: Date): Date | null {
  if (!isCompleted(goal)) return null;
  return goal.completedAt ?? now;
}

/**
 * `completedAt` after contributions are added, edited or deleted (FR-6.8, FR-6.10): reaching the
 * target completes the goal; falling back below it makes the goal active again.
 */
export function completedAtAfterContributions(
  goal: Pick<Goal, "targetAmount" | "completedAt">,
  contributions: Contribution[],
  now: Date,
): Date | null {
  return completedAtAfterChange({ ...goal, contributions }, now);
}

/**
 * `completedAt` after the target changes (FR-6.9, FR-6.11): lowering it to or below the saved
 * amount completes the goal; raising a completed goal's target above it makes it active again.
 */
export function completedAtAfterTarget(
  goal: Pick<Goal, "contributions" | "completedAt">,
  targetAmount: Paise,
  now: Date,
): Date | null {
  return completedAtAfterChange({ ...goal, targetAmount }, now);
}
