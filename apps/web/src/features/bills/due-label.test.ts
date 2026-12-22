import type { CalendarDate } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { dueLabel } from "./due-label.js";

const today = "2026-11-24" as CalendarDate;
const on = (date: string) => dueLabel(date as CalendarDate, today);

describe("dueLabel", () => {
  it("[FR-7.8] reads upcoming dates relative to today", () => {
    expect(on("2026-11-24")).toBe("Today");
    expect(on("2026-11-25")).toBe("Tomorrow");
    expect(on("2026-11-27")).toBe("in 3 days");
  });

  it("[FR-7.9] says how many days a bill is overdue", () => {
    expect(on("2026-11-23")).toBe("1 day overdue");
    expect(on("2026-11-21")).toBe("3 days overdue");
  });
});
