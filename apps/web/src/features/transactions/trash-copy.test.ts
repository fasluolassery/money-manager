import type { CalendarDate } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { trashedLine } from "./trash-copy.js";

const TODAY = "2026-11-25" as CalendarDate;
const TZ = "Asia/Kolkata";

describe("trashedLine", () => {
  it("[FR-9.27] counts 30 days from the day it was deleted, in the user's timezone", () => {
    // 20:00 UTC on the 24th is already the 25th in India.
    expect(trashedLine("2026-11-24T20:00:00.000Z", TODAY, TZ)).toBe("Deleted today · 30 days left");
    expect(trashedLine("2026-11-03T10:00:00.000Z", TODAY, TZ)).toBe(
      "Deleted 3 Nov 2026 · 8 days left",
    );
  });

  it("[FR-9.27] says 1 day, and never fewer than 0", () => {
    expect(trashedLine("2026-10-27T10:00:00.000Z", TODAY, TZ)).toBe(
      "Deleted 27 Oct 2026 · 1 day left",
    );
    expect(trashedLine("2026-10-01T10:00:00.000Z", TODAY, TZ)).toContain("· 0 days left");
  });
});
