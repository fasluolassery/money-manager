import type { CalendarDate, Paise } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import {
  buildNewProfile,
  buildProfileChanges,
  isBackupDue,
  type Profile,
  toMeResponse,
} from "./users.domain.js";

const NOW = new Date("2026-11-24T10:00:00.000Z");
const LATER = new Date("2026-12-01T10:00:00.000Z");
const TODAY = "2026-11-24" as CalendarDate;

function profile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: "p1",
    userId: "user_1",
    timezone: "Asia/Kolkata",
    openingBalance: 0 as Paise,
    openingBalanceDate: TODAY,
    currency: "INR",
    lastBackupAt: null,
    onboardedAt: null,
    createdAt: NOW,
    version: 1,
    ...overrides,
  };
}

describe("buildNewProfile", () => {
  it("[FR-13.1] starts in Asia/Kolkata with a zero balance dated today, not onboarded", () => {
    expect(buildNewProfile("user_1", NOW, TODAY)).toEqual({
      userId: "user_1",
      timezone: "Asia/Kolkata",
      openingBalance: 0,
      openingBalanceDate: TODAY,
      currency: "INR",
      lastBackupAt: null,
      onboardedAt: null,
      createdAt: NOW,
      updatedAt: NOW,
      version: 1,
    });
  });
});

describe("buildProfileChanges", () => {
  it("[FR-13.3] Continue changes the timezone, balance and date, and marks onboarding done", () => {
    const changes = buildProfileChanges(
      profile(),
      {
        timezone: "UTC",
        openingBalance: -5000 as Paise,
        openingBalanceDate: "2026-11-01" as CalendarDate,
      },
      NOW,
    );
    expect(changes).toEqual({
      timezone: "UTC",
      openingBalance: -5000,
      openingBalanceDate: "2026-11-01",
      onboardedAt: NOW,
      updatedAt: NOW,
    });
  });

  it("[FR-13.3] Skip leaves the balance and date out of the changes", () => {
    const changes = buildProfileChanges(profile(), { timezone: "UTC" }, NOW);
    expect(changes).toEqual({ timezone: "UTC", onboardedAt: NOW, updatedAt: NOW });
    expect(changes).not.toHaveProperty("openingBalance");
    expect(changes).not.toHaveProperty("openingBalanceDate");
  });

  it("[FR-13.4] keeps the time onboarding finished at on later saves", () => {
    const changes = buildProfileChanges(profile({ onboardedAt: NOW }), { timezone: "UTC" }, LATER);
    expect(changes.onboardedAt).toBe(NOW);
    expect(changes.updatedAt).toBe(LATER);
  });
});

describe("toMeResponse", () => {
  it("[FR-13.2] shows timestamps as ISO strings and only the fields the client needs", () => {
    const me = toMeResponse(profile({ onboardedAt: NOW }), {
      name: "Save",
      email: "s@example.com",
    });
    expect(me).toEqual({
      name: "Save",
      email: "s@example.com",
      timezone: "Asia/Kolkata",
      openingBalance: 0,
      openingBalanceDate: TODAY,
      currency: "INR",
      lastBackupAt: null,
      onboardedAt: "2026-11-24T10:00:00.000Z",
      version: 1,
    });
  });
});

describe("isBackupDue", () => {
  const SIGNED_UP = new Date("2026-10-01T09:00:00.000Z");
  const BACKED_UP = new Date("2026-11-01T18:30:00.000Z");
  const daysAfter = (start: Date, days: number) =>
    new Date(start.getTime() + days * 24 * 60 * 60 * 1000);

  it.each([
    [29, false],
    [30, true],
    [31, true],
  ])("[FR-10.5] with no backup yet, %i days after signup → %s", (days, due) => {
    const never = profile({ createdAt: SIGNED_UP, lastBackupAt: null });
    expect(isBackupDue(never, daysAfter(SIGNED_UP, days))).toBe(due);
  });

  it.each([
    [29, false],
    [30, true],
    [31, true],
  ])("[FR-10.5] %i days after the last backup → %s", (days, due) => {
    const backedUp = profile({ createdAt: SIGNED_UP, lastBackupAt: BACKED_UP });
    expect(isBackupDue(backedUp, daysAfter(BACKED_UP, days))).toBe(due);
  });

  it("[FR-10.5] a minute short of 30 days is not yet due", () => {
    const backedUp = profile({ lastBackupAt: BACKED_UP });
    const almost = new Date(daysAfter(BACKED_UP, 30).getTime() - 60_000);
    expect(isBackupDue(backedUp, almost)).toBe(false);
  });
});
