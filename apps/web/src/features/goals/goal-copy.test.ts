import type { CalendarDate, Paise } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { overdueLabel, progressLabel, remainingLine } from "./goal-copy.js";

const today = "2026-11-24" as CalendarDate;
const goal = {
  saved: 1_400_000 as Paise,
  targetAmount: 2_000_000 as Paise,
  remaining: 600_000 as Paise,
  deadline: "2027-01-08" as CalendarDate | null,
  status: "active" as const,
};

describe("goal copy", () => {
  it("[FR-6.6] shows saved of target, what's left and the time left", () => {
    expect(progressLabel(goal)).toBe("₹14,000 of ₹20,000");
    expect(remainingLine(goal, today)).toBe("₹6,000 to go · 45 days left");
    expect(remainingLine({ ...goal, deadline: "2026-11-25" as CalendarDate }, today)).toBe(
      "₹6,000 to go · 1 day left",
    );
    expect(remainingLine({ ...goal, deadline: today }, today)).toBe(
      "₹6,000 to go · last day today",
    );
    expect(remainingLine({ ...goal, deadline: null }, today)).toBe("₹6,000 to go");
  });

  it("[FR-6.7] an overdue goal says how late instead of the days left", () => {
    const late = { ...goal, deadline: "2026-11-21" as CalendarDate, status: "overdue" as const };
    expect(remainingLine(late, today)).toBe("₹6,000 to go");
    expect(overdueLabel("2026-11-21" as CalendarDate, today)).toBe("3 days overdue");
    expect(overdueLabel("2026-11-23" as CalendarDate, today)).toBe("1 day overdue");
  });
});
