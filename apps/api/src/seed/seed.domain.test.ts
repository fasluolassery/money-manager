import { type CalendarDate, MAX_AMOUNT_PAISE } from "@money-manager/shared";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  assertSafeToSeed,
  databaseNameInUri,
  sampleBills,
  sampleGoals,
  sampleLending,
  sampleTransactions,
  seededRandom,
  seedOpeningBalance,
  UnsafeSeedTargetError,
} from "./seed.domain.js";

const date = (value: string) => value as CalendarDate;
const LOCAL = "mongodb://localhost:27017";

describe("assertSafeToSeed", () => {
  it("refuses to run with NODE_ENV=production", () => {
    expect(() =>
      assertSafeToSeed({ nodeEnv: "production", uri: LOCAL, dbName: "money-manager-dev" }),
    ).toThrow(UnsafeSeedTargetError);
  });

  it("refuses a database whose name doesn't end with -dev", () => {
    expect(() =>
      assertSafeToSeed({ nodeEnv: "development", uri: LOCAL, dbName: "money-manager" }),
    ).toThrow(/doesn't end with -dev/);
    expect(() =>
      assertSafeToSeed({
        nodeEnv: "development",
        uri: "mongodb+srv://u:p@cluster.example.net/money-manager?retryWrites=true",
        dbName: "money-manager-dev",
      }),
    ).toThrow(/"money-manager"/);
  });

  it("allows the development database", () => {
    expect(() =>
      assertSafeToSeed({
        nodeEnv: "development",
        uri: "mongodb://localhost:27017/money-manager-dev",
        dbName: "money-manager-dev",
      }),
    ).not.toThrow();
  });
});

describe("databaseNameInUri", () => {
  it("reads the database from the path, ignoring options", () => {
    expect(databaseNameInUri("mongodb+srv://u:p@h.example.net/app-dev?w=majority")).toBe("app-dev");
    expect(databaseNameInUri(LOCAL)).toBeNull();
    expect(databaseNameInUri(`${LOCAL}/?replicaSet=rs0`)).toBeNull();
  });
});

describe("sampleTransactions", () => {
  const today = date("2026-12-22");

  it("is the same list every time for the same day", () => {
    expect(sampleTransactions(today)).toEqual(sampleTransactions(today));
  });

  it("covers about three months up to today, with several pages of transactions", () => {
    const samples = sampleTransactions(today);
    const dates = samples.map((s) => s.date).sort();
    expect(dates[0]).toBe("2026-09-01");
    expect((dates.at(-1) ?? "") <= today).toBe(true);
    expect(samples.length).toBeGreaterThan(150);
    expect(new Set(samples.map((s) => s.category)).size).toBeGreaterThanOrEqual(8);
  });

  it("pays salary and rent each month and never dates anything after today", () => {
    const samples = sampleTransactions(date("2026-12-01"));
    const salaries = samples.filter((s) => s.category === "Salary").map((s) => s.date);
    expect(salaries).toEqual(["2026-09-01", "2026-10-01", "2026-11-01", "2026-12-01"]);
    expect(samples.some((s) => s.category === "Rent" && s.date === "2026-12-02")).toBe(false);
  });

  it("only makes valid amounts, types and text", () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 10_000 }), (seed) => {
        for (const sample of sampleTransactions(today, seed)) {
          expect(Number.isInteger(sample.amount) && sample.amount > 0).toBe(true);
          expect(sample.amount <= MAX_AMOUNT_PAISE).toBe(true);
          expect(["expense", "income"]).toContain(sample.type);
          expect(sample.payee == null || sample.payee.length > 0).toBe(true);
          expect(sample.note == null || sample.note.length > 0).toBe(true);
        }
      }),
      { numRuns: 20 },
    );
  });
});

describe("seed helpers", () => {
  it("gives the same numbers for the same seed, all between 0 and 1", () => {
    const first = seededRandom(7);
    const second = seededRandom(7);
    const values = Array.from({ length: 100 }, () => first());
    expect(values).toEqual(Array.from({ length: 100 }, () => second()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it("opens with ₹25,000 on the first seeded day", () => {
    expect(seedOpeningBalance(date("2026-12-22"))).toEqual({
      amount: 2_500_000,
      date: "2026-09-01",
    });
  });
});

describe("sampleBills", () => {
  it("has a bill in every status around today", () => {
    const bills = sampleBills(date("2026-12-22"));
    expect(bills.map((b) => [b.name, b.nextDueDate])).toEqual([
      ["Electricity", "2026-12-24"],
      ["Broadband", "2026-12-19"],
      ["Netflix", "2027-01-15"],
      ["Health insurance", "2027-01-28"],
    ]);
  });
});

describe("sampleLending", () => {
  it("has an overdue loan, an open one and a borrowed one, with valid dates", () => {
    const records = sampleLending(date("2026-12-22"));
    expect(records.map((r) => [r.person, r.direction, r.date, r.dueDate ?? null])).toEqual([
      ["Rahul", "lent", "2026-11-12", "2026-12-12"],
      ["Asha", "lent", "2026-12-16", null],
      ["Vikram", "borrowed", "2026-12-02", "2027-01-31"],
    ]);
  });
});

describe("sampleGoals", () => {
  it("has one goal on its way, one just started and one completed", () => {
    const goals = sampleGoals(date("2026-12-22"));
    const saved = goals.map((g) => g.contributions.reduce((sum, c) => sum + c.amount, 0));
    expect(goals.map((g) => g.goal.name)).toEqual(["Goa trip", "New laptop", "Emergency fund"]);
    expect(saved).toEqual([1_400_000, 500_000, 1_000_000]);
    expect(goals[0]?.goal.deadline).toBe("2027-02-20");
    expect(goals.flatMap((g) => g.contributions).every((c) => c.date <= "2026-12-22")).toBe(true);
  });
});
