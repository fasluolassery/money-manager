import {
  addMonths,
  type BillFrequency,
  type CalendarDate,
  dayOfMonth,
  monthBounds,
  monthOf,
} from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { billStatus, dueThrough, nextDueDate, scheduleFrom } from "./bills.domain.js";

const date = (value: string) => value as CalendarDate;

/** The next `count` due dates from a first due date. */
function dueDates(first: string, frequency: BillFrequency, count: number): string[] {
  const { nextDueDate: start, dueDay } = scheduleFrom(date(first));
  const dates = [start];
  for (let i = 1; i < count; i += 1) {
    dates.push(nextDueDate(dates[i - 1] as CalendarDate, dueDay, frequency));
  }
  return dates;
}

describe("nextDueDate", () => {
  it("[FR-7.3] [FR-7.4] keeps the 31st, falling back to the end of February", () => {
    expect(dueDates("2027-01-31", "monthly", 3)).toEqual([
      "2027-01-31",
      "2027-02-28",
      "2027-03-31",
    ]);
    expect(dueDates("2028-01-31", "monthly", 3)).toEqual([
      "2028-01-31",
      "2028-02-29",
      "2028-03-31",
    ]);
  });

  it("[FR-7.4] moves a quarterly bill on the 30th through February and back", () => {
    expect(dueDates("2026-11-30", "quarterly", 3)).toEqual([
      "2026-11-30",
      "2027-02-28",
      "2027-05-30",
    ]);
  });

  it("[FR-7.4] keeps the 15th on the 15th, across a year end", () => {
    expect(dueDates("2026-11-15", "monthly", 4)).toEqual([
      "2026-11-15",
      "2026-12-15",
      "2027-01-15",
      "2027-02-15",
    ]);
  });

  it("[FR-7.5] moves from the due date, whenever the bill was paid", () => {
    // Paying 10 days late changes nothing: only the due date and the day go in.
    expect(nextDueDate(date("2026-11-05"), 5, "monthly")).toBe("2026-12-05");
  });

  it("[FR-7.6] a due date set by hand becomes the remembered day", () => {
    expect(scheduleFrom(date("2026-12-12"))).toEqual({ nextDueDate: "2026-12-12", dueDay: 12 });
  });
});

const anyDay = fc
  .date({ min: new Date("2000-01-01"), max: new Date("2099-12-31"), noInvalidDate: true })
  .map((value) => date(value.toISOString().slice(0, 10)));
const frequency = fc.constantFrom<BillFrequency>("monthly", "quarterly");

describe("due date invariants", () => {
  it("[FR-7.4] each next date is 1 or 3 months on, on the day or the month's last day", () => {
    fc.assert(
      fc.property(anyDay, fc.integer({ min: 1, max: 31 }), frequency, (due, dueDay, freq) => {
        const next = nextDueDate(due, dueDay, freq);
        const step = freq === "monthly" ? 1 : 3;
        expect(monthOf(next)).toBe(addMonths(monthOf(due), step));
        const lastDay = dayOfMonth(monthBounds(monthOf(next)).last);
        expect(dayOfMonth(next)).toBe(Math.min(dueDay, lastDay));
        expect(next > due).toBe(true);
      }),
    );
  });

  it("[FR-7.3] the schedule never drifts: after a short month it returns to the remembered day", () => {
    fc.assert(
      fc.property(anyDay, frequency, fc.integer({ min: 2, max: 24 }), (first, freq, count) => {
        const dueDay = dayOfMonth(first);
        for (const due of dueDates(first, freq, count)) {
          const lastDay = dayOfMonth(monthBounds(monthOf(date(due))).last);
          expect(dayOfMonth(date(due))).toBe(Math.min(dueDay, lastDay));
        }
      }),
    );
  });
});

describe("billStatus", () => {
  const bill = { paused: false, nextDueDate: date("2026-11-10") };

  it("[FR-7.8] is upcoming from exactly 3 days before the due date, and later before that", () => {
    expect(billStatus(bill, date("2026-11-06"))).toBe("later");
    expect(billStatus(bill, date("2026-11-07"))).toBe("upcoming");
  });

  it("[FR-7.8] [FR-7.9] is upcoming on the due date and overdue the day after", () => {
    expect(billStatus(bill, date("2026-11-10"))).toBe("upcoming");
    expect(billStatus(bill, date("2026-11-11"))).toBe("overdue");
  });

  it("[FR-7.16] a paused bill never reminds or goes overdue", () => {
    const paused = { ...bill, paused: true };
    expect(billStatus(paused, date("2026-11-09"))).toBe("paused");
    expect(billStatus(paused, date("2027-03-01"))).toBe("paused");
  });

  it("[FR-7.9] [FR-7.10] overdue exactly when an active bill's due date is before today", () => {
    fc.assert(
      fc.property(anyDay, anyDay, fc.boolean(), (due, today, paused) => {
        const status = billStatus({ paused, nextDueDate: due }, today);
        if (paused) expect(status).toBe("paused");
        else expect(status === "overdue").toBe(due < today);
      }),
    );
  });
});

describe("dueThrough", () => {
  it("[FR-7.8] Home shows bills due up to 3 days from today", () => {
    expect(dueThrough("2026-11-24" as CalendarDate)).toBe("2026-11-27");
    expect(dueThrough("2026-12-30" as CalendarDate)).toBe("2027-01-02");
  });
});
