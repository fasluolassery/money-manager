import type { CalendarDate, Id, Paise } from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { RuleViolationError } from "../../errors.js";
import {
  assertAcceptsContributions,
  type Contribution,
  completedAtAfterContributions,
  completedAtAfterTarget,
  type Goal,
  goalStatus,
  isCompleted,
  progress,
  savedAmount,
} from "./goals.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const EARLIER = new Date("2026-11-01T10:00:00.000Z");
const paise = (n: number) => n as Paise;
const date = (d: string) => d as CalendarDate;
const contribution = (n: number, amount: number): Contribution => ({
  id: `c${n}` as Id,
  amount: paise(amount),
  date: date("2026-11-10"),
  idempotencyKey: null,
});

/** Goa trip: ₹20,000 by 31 Dec, with ₹14,000 saved in two contributions. */
const goal = (overrides: Partial<Goal> = {}): Goal => ({
  id: "g1" as Id,
  userId: "user_1",
  name: "Goa trip",
  targetAmount: paise(2_000_000),
  deadline: date("2026-12-31"),
  icon: "beach",
  colour: "blue",
  contributions: [contribution(1, 1_000_000), contribution(2, 400_000)],
  completedAt: null,
  version: 1,
  ...overrides,
});

describe("progress", () => {
  it("[FR-6.6] shows saved, remaining and the percentage reached", () => {
    expect(savedAmount(goal())).toBe(1_400_000);
    expect(progress(goal())).toEqual({ saved: 1_400_000, remaining: 600_000, percent: 70 });
  });

  it("[FR-6.6] [FR-6.8] a contribution past the target leaves nothing remaining and 100%", () => {
    const over = goal({ contributions: [contribution(1, 2_300_000)] });
    expect(progress(over)).toEqual({ saved: 2_300_000, remaining: 0, percent: 100 });
  });
});

describe("goalStatus", () => {
  it("[FR-6.7] is active below the target, overdue after the deadline, completed at the target", () => {
    expect(goalStatus(goal(), date("2026-12-31"))).toBe("active");
    expect(goalStatus(goal(), date("2027-01-01"))).toBe("overdue");
    expect(goalStatus(goal({ deadline: null }), date("2030-01-01"))).toBe("active");
    const done = goal({ contributions: [contribution(1, 2_000_000)] });
    expect(goalStatus(done, date("2027-01-01"))).toBe("completed");
  });
});

describe("contributions", () => {
  it("[FR-6.8] a completed goal takes no new contributions", () => {
    expect(() => assertAcceptsContributions(goal())).not.toThrow();
    const done = goal({ contributions: [contribution(1, 2_000_000)] });
    expect(() => assertAcceptsContributions(done)).toThrow(RuleViolationError);
  });

  it("[FR-6.8] the contribution that reaches the target completes the goal, and the time stays", () => {
    const reached = [...goal().contributions, contribution(3, 700_000)];
    expect(completedAtAfterContributions(goal(), reached, NOW)).toBe(NOW);
    expect(completedAtAfterContributions(goal({ completedAt: EARLIER }), reached, NOW)).toBe(
      EARLIER,
    );
  });

  it("[FR-6.10] editing or deleting contributions below the target makes it active again", () => {
    const done = goal({ completedAt: EARLIER });
    expect(completedAtAfterContributions(done, [contribution(1, 1_999_999)], NOW)).toBeNull();
    expect(completedAtAfterContributions(done, [], NOW)).toBeNull();
  });
});

describe("target changes", () => {
  it("[FR-6.9] lowering the target to or below the saved amount completes the goal", () => {
    expect(completedAtAfterTarget(goal(), paise(1_400_000), NOW)).toBe(NOW);
    expect(completedAtAfterTarget(goal(), paise(1_000_000), NOW)).toBe(NOW);
    expect(completedAtAfterTarget(goal(), paise(1_400_001), NOW)).toBeNull();
  });

  it("[FR-6.11] raising a completed goal's target above the saved amount reopens it", () => {
    const done = goal({ completedAt: EARLIER });
    expect(completedAtAfterTarget(done, paise(1_500_000), NOW)).toBeNull();
    expect(completedAtAfterTarget(done, paise(1_400_000), NOW)).toBe(EARLIER);
  });
});

// ─── Properties (DESIGN 10.8) ────────────────────────────────────────────────

const amount = fc.integer({ min: 1, max: 10_000_000 });
const anyGoal = fc
  .tuple(amount, fc.array(amount, { maxLength: 10 }), fc.boolean())
  .map(([target, amounts, wasDone]) =>
    goal({
      targetAmount: paise(target),
      contributions: amounts.map((a, i) => contribution(i, a)),
      completedAt: wasDone ? EARLIER : null,
    }),
  );

describe("goal properties", () => {
  it("[FR-6.6] saved + remaining covers the target, and the percent stays within 0 to 100", () => {
    fc.assert(
      fc.property(anyGoal, (g) => {
        const { saved, remaining, percent } = progress(g);
        expect(saved + remaining).toBeGreaterThanOrEqual(g.targetAmount);
        expect(percent).toBeGreaterThanOrEqual(0);
        expect(percent).toBeLessThanOrEqual(100);
        expect(percent === 100).toBe(isCompleted(g));
      }),
    );
  });

  it("[FR-6.7] [FR-6.9] [FR-6.10] [FR-6.11] completedAt is set exactly when the target is reached", () => {
    fc.assert(
      fc.property(anyGoal, amount, (g, target) => {
        const after = completedAtAfterTarget(g, paise(target), NOW);
        expect(after !== null).toBe(savedAmount(g) >= target);
        if (after !== null && g.completedAt !== null) expect(after).toBe(g.completedAt);
      }),
    );
  });

  it("[FR-6.7] a completed goal is never overdue", () => {
    fc.assert(
      fc.property(anyGoal, fc.constantFrom("2026-01-01", "2030-01-01"), (g, today) => {
        if (isCompleted(g)) expect(goalStatus(g, date(today))).toBe("completed");
      }),
    );
  });
});
