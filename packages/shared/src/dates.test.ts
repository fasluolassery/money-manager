import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  type CalendarDate,
  currentTimezoneName,
  dayInMonth,
  dayOfMonth,
  daysBetween,
  formatFormDate,
  formatListDate,
  formatMonthName,
  fromLocalDate,
  isCalendarDate,
  isMonth,
  isTimezone,
  type Month,
  monthBlocks,
  monthBounds,
  monthOf,
  todayIn,
  toLocalDate,
  weekBounds,
  weekdayName,
} from "./dates.js";

function date(value: string): CalendarDate {
  if (!isCalendarDate(value)) throw new Error(`Not a calendar date: ${value}`);
  return value;
}

function month(value: string): Month {
  if (!isMonth(value)) throw new Error(`Not a month: ${value}`);
  return value;
}

const anyDate = fc
  .date({
    min: new Date("1900-01-01T00:00:00Z"),
    max: new Date("2200-12-31T00:00:00Z"),
    noInvalidDate: true,
  })
  .map((d) => date(d.toISOString().slice(0, 10)));

describe("calendar dates", () => {
  it("[FR-9.7] are YYYY-MM-DD with no time of day, and real days only", () => {
    expect(isCalendarDate("2026-11-10")).toBe(true);
    expect(isCalendarDate("2028-02-29")).toBe(true);
    for (const value of [
      "2026-11-10T10:00",
      "2026-13-01",
      "2026-02-29",
      "2026-04-31",
      "2026-2-1",
      "",
      20261110,
      null,
    ])
      expect(isCalendarDate(value), String(value)).toBe(false);
  });

  it("[FR-9.7] accepts every real day between 1900 and 2200", () => {
    fc.assert(
      fc.property(anyDate, (d) => {
        expect(isCalendarDate(d)).toBe(true);
      }),
    );
  });
});

describe("todayIn", () => {
  it("[FR-9.8] [FR-9.7] gives the previous day at 18:29 UTC and the next day at 18:31 UTC in Asia/Kolkata", () => {
    expect(todayIn("Asia/Kolkata", new Date("2026-11-09T18:29:00Z"))).toBe("2026-11-09");
    expect(todayIn("Asia/Kolkata", new Date("2026-11-09T18:31:00Z"))).toBe("2026-11-10");
  });

  it("[FR-9.8] follows the user's own timezone", () => {
    const instant = new Date("2026-11-10T03:00:00Z");
    expect(todayIn("America/New_York", instant)).toBe("2026-11-09");
    expect(todayIn("Asia/Kolkata", instant)).toBe("2026-11-10");
  });

  it("[FR-9.8] in Asia/Kolkata is always the UTC date 5 hours 30 minutes later", () => {
    const istOffset = 330 * 60 * 1000;
    fc.assert(
      fc.property(
        fc.date({ noInvalidDate: true, min: new Date(0), max: new Date("2200-01-01") }),
        (now) => {
          const expected = new Date(now.getTime() + istOffset).toISOString().slice(0, 10);
          expect(todayIn("Asia/Kolkata", now)).toBe(expected);
        },
      ),
    );
  });

  it("[FR-9.8] calls India's timezone by its current name and leaves the others", () => {
    expect(currentTimezoneName("Asia/Calcutta")).toBe("Asia/Kolkata");
    expect(currentTimezoneName("Europe/London")).toBe("Europe/London");
  });

  it("[FR-9.8] only accepts timezones the built-in Intl API knows", () => {
    expect(isTimezone("Asia/Kolkata")).toBe(true);
    expect(isTimezone("Europe/London")).toBe(true);
    for (const value of ["Mars/Base", "", "+05:30x", 5, null])
      expect(isTimezone(value)).toBe(false);
  });
});

describe("months", () => {
  it("[FR-14.5] run from the 1st to the last day of the calendar month", () => {
    expect(monthOf(date("2026-11-10"))).toBe("2026-11");
    expect(monthBounds(month("2026-11"))).toEqual({ first: "2026-11-01", last: "2026-11-30" });
    expect(monthBounds(month("2026-12")).last).toBe("2026-12-31");
  });

  it("[FR-14.5] give February 29 days in leap years and 28 otherwise", () => {
    expect(monthBounds(month("2028-02")).last).toBe("2028-02-29");
    expect(monthBounds(month("2026-02")).last).toBe("2026-02-28");
    expect(monthBounds(month("2000-02")).last).toBe("2000-02-29");
    expect(monthBounds(month("2100-02")).last).toBe("2100-02-28");
  });

  it("[FR-14.5] always contain the day they were taken from", () => {
    fc.assert(
      fc.property(anyDate, (d) => {
        const { first, last } = monthBounds(monthOf(d));
        expect(first <= d && d <= last).toBe(true);
        expect(isCalendarDate(last)).toBe(true);
      }),
    );
  });
});

describe("month arithmetic", () => {
  it("[FR-5.9] steps across year ends in both directions", () => {
    expect(addMonths(month("2026-11"), 1)).toBe("2026-12");
    expect(addMonths(month("2026-12"), 1)).toBe("2027-01");
    expect(addMonths(month("2027-01"), -1)).toBe("2026-12");
    expect(addMonths(month("2026-11"), -23)).toBe("2024-12");
    expect(addMonths(month("2026-11"), 0)).toBe("2026-11");
  });

  it("[FR-5.9] adding then taking away the same number of months is a no-op", () => {
    fc.assert(
      fc.property(anyDate, fc.integer({ min: -240, max: 240 }), (d, delta) => {
        const start = monthOf(d);
        const moved = addMonths(start, delta);
        expect(isMonth(moved)).toBe(true);
        expect(addMonths(moved, -delta)).toBe(start);
      }),
    );
  });

  it("[FR-5.16] keeps a day that fits and stops at the last day of a shorter month", () => {
    expect(dayOfMonth(date("2026-11-10"))).toBe(10);
    expect(dayInMonth(month("2026-10"), 10)).toBe("2026-10-10");
    expect(dayInMonth(month("2026-02"), 31)).toBe("2026-02-28");
    expect(dayInMonth(month("2028-02"), 30)).toBe("2028-02-29");
    expect(dayInMonth(month("2026-04"), 31)).toBe("2026-04-30");
  });
});

describe("local dates", () => {
  it("[FR-9.7] turn a calendar date into local midnight and back to the same date", () => {
    fc.assert(
      fc.property(anyDate, (d) => {
        expect(fromLocalDate(toLocalDate(d))).toBe(d);
      }),
    );
  });

  it("[FR-9.7] ignore the time of day of a local Date", () => {
    expect(fromLocalDate(new Date(2026, 10, 24, 23, 59, 59))).toBe("2026-11-24");
    expect(fromLocalDate(new Date(2026, 0, 5, 0, 0, 0))).toBe("2026-01-05");
  });
});

describe("date formats", () => {
  it("[FR-14.4] show 10 Nov 2026 in lists and 10/11/2026 in forms", () => {
    expect(formatListDate(date("2026-11-10"))).toBe("10 Nov 2026");
    expect(formatListDate(date("2026-01-05"))).toBe("5 Jan 2026");
    expect(formatFormDate(date("2026-11-10"))).toBe("10/11/2026");
    expect(formatFormDate(date("2026-01-05"))).toBe("05/01/2026");
  });

  it("[FR-14.4] write every date as DD/MM/YYYY that reads back as the same date", () => {
    fc.assert(
      fc.property(anyDate, (d) => {
        expect(formatFormDate(d).split("/").reverse().join("-")).toBe(d);
      }),
    );
  });
});

describe("month names", () => {
  it("[FR-14.5] names a calendar month in full, for headings", () => {
    expect(formatMonthName(month("2026-11"))).toBe("November");
    expect(formatMonthName(month("2027-01"))).toBe("January");
  });
});

describe("daysBetween", () => {
  it("[FR-7.8] [FR-7.9] counts calendar days across month, year and leap days", () => {
    expect(daysBetween(date("2026-11-24"), date("2026-11-27"))).toBe(3);
    expect(daysBetween(date("2026-11-24"), date("2026-11-24"))).toBe(0);
    expect(daysBetween(date("2026-11-24"), date("2026-11-21"))).toBe(-3);
    expect(daysBetween(date("2026-12-30"), date("2027-01-02"))).toBe(3);
    expect(daysBetween(date("2028-02-28"), date("2028-03-01"))).toBe(2);
  });
});

describe("addDays", () => {
  it("[FR-7.8] moves across month and year ends and leap days", () => {
    expect(addDays(date("2026-11-10"), -3)).toBe("2026-11-07");
    expect(addDays(date("2026-03-02"), -3)).toBe("2026-02-27");
    expect(addDays(date("2028-03-01"), -1)).toBe("2028-02-29");
    expect(addDays(date("2026-12-30"), 3)).toBe("2027-01-02");
  });

  it("[FR-7.8] adding then taking away the same days is a no-op", () => {
    fc.assert(
      fc.property(anyDate, fc.integer({ min: -400, max: 400 }), (d, days) => {
        const moved = addDays(d, days);
        expect(isCalendarDate(moved)).toBe(true);
        expect(addDays(moved, -days)).toBe(d);
      }),
    );
  });
});

describe("weekBounds", () => {
  it("[FR-14.7] runs from Monday to Sunday, across a new year too", () => {
    const week = { first: "2026-12-28", last: "2027-01-03" };
    expect(weekBounds(date("2027-01-01"))).toEqual(week);
    expect(weekBounds(date("2026-12-28"))).toEqual(week);
    expect(weekBounds(date("2027-01-03"))).toEqual(week);
    expect(weekBounds(date("2027-01-04")).first).toBe("2027-01-04");
  });

  it("[FR-14.7] always holds its date, lasts 7 days, and is the same for each of them", () => {
    fc.assert(
      fc.property(anyDate, fc.integer({ min: 0, max: 6 }), (d, offset) => {
        const { first, last } = weekBounds(d);
        expect(first <= d && d <= last).toBe(true);
        expect(daysBetween(first, last)).toBe(6);
        expect(toLocalDate(first).getDay()).toBe(1);
        expect(weekBounds(addDays(first, offset))).toEqual({ first, last });
      }),
    );
  });
});

describe("monthBlocks", () => {
  const ends = (value: string) => monthBlocks(month(value)).map(({ last }) => dayOfMonth(last));

  it("[FR-14.7] has blocks of 7 days, and a fifth from the 29th if the month has one", () => {
    expect(ends("2026-02")).toEqual([7, 14, 21, 28]);
    expect(ends("2028-02")).toEqual([7, 14, 21, 28, 29]);
    expect(monthBlocks(month("2027-01")).at(-1)).toEqual({
      first: "2027-01-29",
      last: "2027-01-31",
    });
  });

  it("[FR-14.7] covers every day of the month exactly once, in order", () => {
    fc.assert(
      fc.property(anyDate, (d) => {
        const blocks = monthBlocks(monthOf(d));
        const { first, last } = monthBounds(monthOf(d));
        expect([blocks[0]?.first, blocks.at(-1)?.last]).toEqual([first, last]);
        for (const [i, block] of blocks.slice(1).entries()) {
          expect(daysBetween(blocks[i]?.last ?? first, block.first)).toBe(1);
        }
      }),
    );
  });
});

describe("weekdayName", () => {
  it("[FR-12.3] names the day of the week", () => {
    expect(weekdayName(date("2027-01-01"))).toBe("Friday");
    expect(weekdayName(date("2026-12-28"))).toBe("Monday");
  });
});
