import { type CalendarDate, daysBetween, type Paise, sumPaise } from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { barsFor, homePeriodRanges, spanOf } from "./reports.domain.js";

const date = (value: string) => value as CalendarDate;
const paise = (value: number) => value as Paise;

describe("homePeriodRanges", () => {
  it("[FR-12.3] [FR-14.7] gives the month, the week and today, each with its bars", () => {
    const { month, week, day } = homePeriodRanges(date("2027-01-01"));
    expect([month.from, month.to, month.bars.length]).toEqual(["2027-01-01", "2027-01-31", 5]);
    expect([week.from, week.to, week.bars.length]).toEqual(["2026-12-28", "2027-01-03", 7]);
    expect(week.bars[4]).toEqual({ from: "2027-01-01", to: "2027-01-01" });
    expect(day).toEqual({ from: "2027-01-01", to: "2027-01-01", bars: [] });
  });
});

describe("spanOf", () => {
  const range = (from: string, to: string) => ({ from: date(from), to: date(to) });
  const month = range("2027-01-01", "2027-01-31");

  it("[FR-12.3] covers a week that starts before, ends after, or sits inside the month", () => {
    const at = (from: string, to: string) => spanOf(month, range(from, to));
    expect(at("2026-12-28", "2027-01-03")).toEqual(range("2026-12-28", "2027-01-31"));
    expect(at("2027-01-25", "2027-02-02")).toEqual(range("2027-01-01", "2027-02-02"));
    expect(at("2027-01-11", "2027-01-17")).toEqual(month);
    expect(spanOf(range("2026-12-28", "2027-01-03"), month).to).toBe("2027-01-31");
  });
});

const anyDay = fc
  .date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true })
  .map((value) => date(value.toISOString().slice(0, 10)));

describe("barsFor", () => {
  it("[FR-12.3] adds each day's spending to its bar, and shows 0 for a bar with none", () => {
    const ranges = [
      { from: date("2027-01-01"), to: date("2027-01-07") },
      { from: date("2027-01-08"), to: date("2027-01-14") },
    ];
    const days = [
      { date: date("2026-12-31"), spent: paise(900) },
      { date: date("2027-01-01"), spent: paise(100) },
      { date: date("2027-01-07"), spent: paise(50) },
    ];
    expect(barsFor(ranges, days).map((bar) => bar.spent)).toEqual([150, 0]);
  });

  it("[FR-12.3] a period's bars add up to the spending on its days, whatever the days", () => {
    const anySpending = fc.uniqueArray(
      fc.record({ date: anyDay, spent: fc.integer({ min: 1, max: 1_000_000 }).map(paise) }),
      { selector: (row) => row.date, maxLength: 60 },
    );
    fc.assert(
      fc.property(anyDay, anySpending, (today, days) => {
        const { month, week } = homePeriodRanges(today);
        for (const period of [month, week]) {
          const inside = days.filter((d) => d.date >= period.from && d.date <= period.to);
          const bars = barsFor(period.bars, days);
          expect(sumPaise(bars.map((b) => b.spent))).toBe(sumPaise(inside.map((d) => d.spent)));
        }
        expect(daysBetween(week.from, week.to)).toBe(6);
      }),
    );
  });
});
