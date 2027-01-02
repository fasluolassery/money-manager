import type { z } from "zod";

/** A date with no time of day, "YYYY-MM-DD" (Spec Rule 9). Compares correctly as a string. */
export type CalendarDate = string & z.$brand<"CalendarDate">;
/** A calendar month, "YYYY-MM". */
export type Month = string & z.$brand<"Month">;

/** The timezone every new profile starts with (Spec Rule 13). */
export const DEFAULT_TIMEZONE = "Asia/Kolkata";

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH = /^(\d{4})-(\d{2})$/;
const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const THIRTY_DAY_MONTHS = new Set([4, 6, 9, 11]);

const padTwoDigits = (value: number) => String(value).padStart(2, "0");
const isLeapYear = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

function countDaysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return THIRTY_DAY_MONTHS.has(month) ? 30 : 31;
}

const isMonthNumber = (month: number) => month >= 1 && month <= 12;

export function isCalendarDate(value: unknown): value is CalendarDate {
  if (typeof value !== "string") return false;
  const match = CALENDAR_DATE.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number) as [number, number, number];
  return isMonthNumber(month) && day >= 1 && day <= countDaysInMonth(year, month);
}

export function isMonth(value: unknown): value is Month {
  if (typeof value !== "string") return false;
  const match = MONTH.exec(value);
  return match !== null && isMonthNumber(Number(match[2]));
}

/** Whether the built-in `Intl` API knows this IANA timezone, e.g. "Asia/Kolkata". */
export function isTimezone(value: unknown): value is string {
  if (typeof value !== "string" || value === "") return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Chrome still reports India's timezone by its old name. */
const OLD_TIMEZONE_NAME = "Asia/Calcutta";

/** The timezone under its current name: "Asia/Kolkata" for "Asia/Calcutta" (FR-9.8). */
export function currentTimezoneName(timezone: string): string {
  return timezone === OLD_TIMEZONE_NAME ? "Asia/Kolkata" : timezone;
}

/** Today's calendar date in a timezone, at the instant `now` (Spec Rule 9). */
export function todayIn(timezone: string, now: Date): CalendarDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}` as CalendarDate;
}

/** The calendar date a local-time `Date` falls on, for pickers that hand back a `Date`. */
export function fromLocalDate(date: Date): CalendarDate {
  const year = String(date.getFullYear()).padStart(4, "0");
  return `${year}-${padTwoDigits(date.getMonth() + 1)}-${padTwoDigits(date.getDate())}` as CalendarDate;
}

/** Local midnight on a calendar date, for pickers that take a `Date`. */
export function toLocalDate(date: CalendarDate): Date {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function monthOf(date: CalendarDate): Month {
  return date.slice(0, 7) as Month;
}

/** The first and last day of a calendar month (Spec Rule 14). */
export function monthBounds(month: Month): { first: CalendarDate; last: CalendarDate } {
  const last = countDaysInMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)));
  return {
    first: `${month}-01` as CalendarDate,
    last: `${month}-${padTwoDigits(last)}` as CalendarDate,
  };
}

/** The month `delta` months after `month`; a negative `delta` goes back (Spec Rule 14). */
export function addMonths(month: Month, delta: number): Month {
  const index = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + delta;
  const year = Math.floor(index / 12);
  return `${String(year).padStart(4, "0")}-${padTwoDigits(index - year * 12 + 1)}` as Month;
}

/** The calendar date `days` days after `date`; a negative `days` goes back (Spec Rule 9). */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const moved = new Date(Date.UTC(year, month - 1, day + days));
  const y = String(moved.getUTCFullYear()).padStart(4, "0");
  return `${y}-${padTwoDigits(moved.getUTCMonth() + 1)}-${padTwoDigits(moved.getUTCDate())}` as CalendarDate;
}

const MS_PER_DAY = 86_400_000;

function utcDay(date: CalendarDate): number {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

/** How many days from `from` to `to`; negative when `to` is earlier (UI.md 9.2 "in 2 days"). */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((utcDay(to) - utcDay(from)) / MS_PER_DAY);
}

/** The day of the month a date falls on, 1–31. */
export function dayOfMonth(date: CalendarDate): number {
  return Number(date.slice(8, 10));
}

const DAYS_PER_WEEK = 7;

/** The Monday and the Sunday of the week a date falls in (FR-14.7). */
export function weekBounds(date: CalendarDate): { first: CalendarDate; last: CalendarDate } {
  const daysSinceMonday = (new Date(utcDay(date)).getUTCDay() + 6) % DAYS_PER_WEEK;
  const first = addDays(date, -daysSinceMonday);
  return { first, last: addDays(first, DAYS_PER_WEEK - 1) };
}

/** A month in blocks: days 1–7, 8–14, 15–21, 22–28, and 29 to the end if it has one (FR-14.7). */
export function monthBlocks(month: Month): { first: CalendarDate; last: CalendarDate }[] {
  const { first, last } = monthBounds(month);
  return Array.from({ length: Math.ceil(dayOfMonth(last) / DAYS_PER_WEEK) }, (_, index) => {
    const start = addDays(first, index * DAYS_PER_WEEK);
    return { first: start, last: dayInMonth(month, dayOfMonth(start) + DAYS_PER_WEEK - 1) };
  });
}

/** A day of a month, or the month's last day if the month is shorter (Spec Rule 5). */
export function dayInMonth(month: Month, day: number): CalendarDate {
  const lastDay = dayOfMonth(monthBounds(month).last);
  return `${month}-${padTwoDigits(Math.min(day, lastDay))}` as CalendarDate;
}

function splitDate(date: CalendarDate) {
  const [year = "", month = "", day = ""] = date.split("-");
  return { year, month, day };
}

/** "10 Nov 2026", for lists (Spec Rule 14). */
export function formatListDate(date: CalendarDate): string {
  const { year, month, day } = splitDate(date);
  return `${Number(day)} ${MONTH_NAMES[Number(month) - 1] ?? ""} ${year}`;
}

/** "November", for headings such as "Spent in November". */
export function formatMonthName(month: Month): string {
  return new Date(Date.UTC(2000, Number(month.slice(5, 7)) - 1, 1)).toLocaleString("en-IN", {
    month: "long",
    timeZone: "UTC",
  });
}

/** "Monday", for a day of the week's bars (FR-12.3). */
export function weekdayName(date: CalendarDate): string {
  return new Date(utcDay(date)).toLocaleString("en-IN", { weekday: "long", timeZone: "UTC" });
}

/** "10/11/2026" (DD/MM/YYYY), for forms (Spec Rule 14). */
export function formatFormDate(date: CalendarDate): string {
  const { year, month, day } = splitDate(date);
  return `${day}/${month}/${year}`;
}
