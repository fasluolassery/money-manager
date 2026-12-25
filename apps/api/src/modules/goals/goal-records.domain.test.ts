import type { CalendarDate, Id, Paise } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../../errors.js";
import {
  assertDeadlineNotInPast,
  buildGoalChanges,
  buildNewGoal,
  contributionChanges,
  contributionWithKey,
  findContribution,
  toGoalResponse,
} from "./goal-records.domain.js";
import type { Contribution, Goal } from "./goals.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const date = (d: string) => d as CalendarDate;
const contribution = (
  n: number,
  amount: number,
  on: string,
  key: string | null = null,
): Contribution => ({
  id: `c${n}` as Id,
  amount: amount as Paise,
  date: date(on),
  idempotencyKey: key,
});
const goal: Goal = {
  id: "g1" as Id,
  userId: "user_1",
  name: "Goa trip",
  targetAmount: 2_000_000 as Paise,
  deadline: date("2026-12-31"),
  icon: "beach",
  colour: "blue",
  contributions: [contribution(1, 1_400_000, "2026-11-10", "key-1")],
  completedAt: null,
  version: 2,
};

describe("assertDeadlineNotInPast", () => {
  it("[FR-9.4] a deadline can be today or later, or none", () => {
    const today = date("2026-11-24");
    expect(() => assertDeadlineNotInPast(date("2026-11-23"), today)).toThrow(ValidationError);
    expect(() => assertDeadlineNotInPast(today, today)).not.toThrow();
    expect(() => assertDeadlineNotInPast(null, today)).not.toThrow();
    expect(() => assertDeadlineNotInPast(undefined, today)).not.toThrow();
  });
});

describe("building goals", () => {
  it("[FR-6.1] a new goal starts with no contributions and no deadline unless given", () => {
    const made = buildNewGoal(
      "user_1",
      { name: "Laptop", targetAmount: 1 as Paise, icon: "target", colour: "violet" },
      NOW,
    );
    expect(made).toMatchObject({
      deadline: null,
      contributions: [],
      completedAt: null,
      version: 1,
    });
  });

  it("[FR-6.9] [FR-6.11] an edit keeps completedAt unless the target changes", () => {
    expect(buildGoalChanges(goal, { version: 2, name: "Goa" }, NOW)).toEqual({
      name: "Goa",
      completedAt: null,
      updatedAt: NOW,
    });
    expect(
      buildGoalChanges(goal, { version: 2, targetAmount: 1_400_000 as Paise }, NOW),
    ).toMatchObject({
      completedAt: NOW,
    });
  });
});

describe("contributions", () => {
  it("[FR-6.5] finds a contribution by id or retry key", () => {
    expect(findContribution(goal, "c1" as Id).amount).toBe(1_400_000);
    expect(() => findContribution(goal, "c9" as Id)).toThrow(NotFoundError);
    expect(contributionWithKey(goal, "key-1")?.id).toBe("c1");
    expect(contributionWithKey(goal, undefined)).toBeUndefined();
  });

  it("[FR-6.8] [FR-6.10] sorts oldest first and completes once the target is reached", () => {
    const changes = contributionChanges(
      goal,
      [...goal.contributions, contribution(2, 600_000, "2026-11-01")],
      NOW,
    );
    expect(changes.contributions?.map((c) => c.id)).toEqual(["c2", "c1"]);
    expect(changes.completedAt).toBe(NOW);
    expect(contributionChanges({ ...goal, completedAt: NOW }, [], NOW).completedAt).toBeNull();
    const mixed = [
      contribution(3, 1, "2026-11-20"),
      contribution(4, 1, "2026-11-05"),
      contribution(5, 1, "2026-11-20"),
    ];
    expect(contributionChanges(goal, mixed, NOW).contributions?.map((c) => c.id)).toEqual([
      "c4",
      "c3",
      "c5",
    ]);
  });
});

describe("toGoalResponse", () => {
  it("[FR-6.6] shows progress and status with no userId or retry keys", () => {
    const response = toGoalResponse({ ...goal, completedAt: NOW }, date("2027-01-02"));
    expect(response).toMatchObject({
      saved: 1_400_000,
      remaining: 600_000,
      percent: 70,
      status: "overdue",
    });
    expect(response.completedAt).toBe("2026-11-24T10:00:00.000Z");
    expect(response.contributions).toEqual([{ id: "c1", amount: 1_400_000, date: "2026-11-10" }]);
    expect(response).not.toHaveProperty("userId");
    expect(toGoalResponse(goal, date("2026-11-24")).completedAt).toBeNull();
  });
});
