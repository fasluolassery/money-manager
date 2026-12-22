import { addMonths, type CalendarDate, type Month, monthBounds } from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  comparisonRange,
  isMonthInRange,
  reportMonthRange,
  trendMonths,
} from "./reports.domain.js";

const date = (value: string) => value as CalendarDate;
const month = (value: string) => value as Month;

describe("comparisonRange", () => {
  it("[FR-5.16] [FR-9.23] compares the current month so far with the same days last month", () => {
    expect(comparisonRange(month("2026-11"), date("2026-11-10"))).toEqual({
      current: { from: "2026-11-01", to: "2026-11-10" },
      previous: { from: "2026-10-01", to: "2026-10-10" },
    });
  });

  it("[FR-5.16] stops the earlier range at the last day of a shorter month", () => {
    expect(comparisonRange(month("2026-03"), date("2026-03-31")).previous).toEqual({
      from: "2026-02-01",
      to: "2026-02-28",
    });
    expect(comparisonRange(month("2028-03"), date("2028-03-31")).previous).toEqual({
      from: "2028-02-01",
      to: "2028-02-29",
    });
  });

  it("[FR-5.16] compares a past month in full with the full month before", () => {
    expect(comparisonRange(month("2026-02"), date("2026-11-10"))).toEqual({
      current: { from: "2026-02-01", to: "2026-02-28" },
      previous: { from: "2026-01-01", to: "2026-01-31" },
    });
  });

  it("[FR-5.16] [FR-5.9] compares January with the previous December", () => {
    expect(comparisonRange(month("2027-01"), date("2027-01-15"))).toEqual({
      current: { from: "2027-01-01", to: "2027-01-15" },
      previous: { from: "2026-12-01", to: "2026-12-15" },
    });
  });
});

const anyDay = fc
  .date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true })
  .map((value) => date(value.toISOString().slice(0, 10)));
const monthOfDay = (day: CalendarDate) => month(day.slice(0, 7));
const days = (range: { from: CalendarDate; to: CalendarDate }) =>
  Number(range.to.slice(8)) - Number(range.from.slice(8)) + 1;

describe("comparison range invariants", () => {
  it("[FR-5.16] both ranges start on the 1st and stay inside their own months", () => {
    fc.assert(
      fc.property(anyDay, anyDay, (today, chosen) => {
        const chosenMonth = monthOfDay(chosen);
        const { current, previous } = comparisonRange(chosenMonth, today);
        expect(current.from).toBe(monthBounds(chosenMonth).first);
        expect(previous.from).toBe(monthBounds(addMonths(chosenMonth, -1)).first);
        expect(current.to <= monthBounds(chosenMonth).last).toBe(true);
        expect(previous.to <= monthBounds(addMonths(chosenMonth, -1)).last).toBe(true);
        expect(current.from <= current.to && previous.from <= previous.to).toBe(true);
      }),
    );
  });

  it("[FR-5.16] the current month's ranges cover the same days unless last month is shorter", () => {
    fc.assert(
      fc.property(anyDay, (today) => {
        const { current, previous } = comparisonRange(monthOfDay(today), today);
        expect(current.to).toBe(today);
        const shorterBy = days(current) - days(previous);
        expect(shorterBy >= 0 && shorterBy <= 3).toBe(true);
        if (shorterBy > 0) expect(previous.to).toBe(monthBounds(monthOfDay(previous.from)).last);
      }),
    );
  });

  it("[FR-5.16] a past month's ranges are both full months", () => {
    fc.assert(
      fc.property(anyDay, fc.integer({ min: 1, max: 120 }), (today, monthsBack) => {
        const past = addMonths(monthOfDay(today), -monthsBack);
        const { current, previous } = comparisonRange(past, today);
        expect(current.to).toBe(monthBounds(past).last);
        expect(previous.to).toBe(monthBounds(addMonths(past, -1)).last);
      }),
    );
  });
});

describe("trendMonths", () => {
  it("[FR-5.15] lists the last six months, oldest first, across a year end", () => {
    expect(trendMonths(month("2027-02"), 6)).toEqual([
      "2026-09",
      "2026-10",
      "2026-11",
      "2026-12",
      "2027-01",
      "2027-02",
    ]);
  });

  it("[FR-5.15] gives `count` consecutive months ending with the chosen one", () => {
    fc.assert(
      fc.property(anyDay, fc.integer({ min: 1, max: 12 }), (day, count) => {
        const end = monthOfDay(day);
        const months = trendMonths(end, count);
        expect(months).toHaveLength(count);
        expect(months.at(-1)).toBe(end);
        expect(months.slice(1)).toEqual(months.slice(0, -1).map((m) => addMonths(m, 1)));
      }),
    );
  });
});

describe("reportMonthRange", () => {
  it("[FR-5.13] runs from the earlier of the first transaction and the opening date to now", () => {
    const today = date("2026-11-24");
    expect(reportMonthRange(date("2026-09-15"), date("2026-07-02"), today)).toEqual({
      firstMonth: "2026-07",
      lastMonth: "2026-11",
    });
    expect(reportMonthRange(date("2026-09-15"), date("2026-10-02"), today).firstMonth).toBe(
      "2026-09",
    );
    expect(reportMonthRange(date("2026-11-01"), null, today).firstMonth).toBe("2026-11");
  });

  it("[FR-5.13] includes months inside the range and nothing outside it", () => {
    const range = { firstMonth: month("2026-07"), lastMonth: month("2026-11") };
    expect(isMonthInRange(month("2026-07"), range)).toBe(true);
    expect(isMonthInRange(month("2026-11"), range)).toBe(true);
    expect(isMonthInRange(month("2026-06"), range)).toBe(false);
    expect(isMonthInRange(month("2026-12"), range)).toBe(false);
  });
});
