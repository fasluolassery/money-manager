import type { TransactionResponse } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { firstScreen, groupByDay } from "./group-by-day.js";

const tx = (id: string, date: string, type: "expense" | "income", amount: number) =>
  ({
    id,
    type,
    amount,
    currency: "INR",
    categoryId: "6730f1a2b3c4d5e6f7a8b901",
    date,
    payee: null,
    note: null,
    source: { kind: "manual" },
    version: 1,
  }) as unknown as TransactionResponse;

describe("groupByDay", () => {
  it("[FR-12.4] groups by date, newest first, with each day's spent total", () => {
    const days = groupByDay([
      tx("a", "2026-11-24", "expense", 35_000),
      tx("b", "2026-11-24", "income", 500_000),
      tx("c", "2026-11-24", "expense", 90_000),
      tx("d", "2026-11-23", "expense", 12_000),
    ]);

    expect(days.map((d) => [d.date, d.spent, d.transactions.length])).toEqual([
      ["2026-11-24", 125_000, 3],
      ["2026-11-23", 12_000, 1],
    ]);
  });

  it("[FR-12.4] a day with only income spent nothing", () => {
    expect(groupByDay([tx("a", "2026-11-24", "income", 500_000)])[0]?.spent).toBe(0);
  });

  it("[FR-5.1] keeps a transaction once when two pages both have it", () => {
    const days = groupByDay([
      tx("a", "2026-11-24", "expense", 100),
      tx("a", "2026-11-24", "expense", 100),
      tx("b", "2026-11-23", "expense", 200),
    ]);
    expect(days.flatMap((d) => d.transactions.map((t) => t.id))).toEqual(["a", "b"]);
  });
});

describe("firstScreen", () => {
  const onDay = (date: string, count: number) =>
    Array.from({ length: count }, (_, i) => tx(`${date}-${i}`, date, "expense", 100));

  it("[FR-3.4] keeps whole days until they fill a phone's screen", () => {
    const days = groupByDay([
      ...onDay("2026-11-24", 5),
      ...onDay("2026-11-23", 8),
      ...onDay("2026-11-22", 1),
    ]);
    expect(firstScreen(days).map((day) => day.date)).toEqual(["2026-11-24", "2026-11-23"]);
  });

  it("[FR-3.4] keeps a short list whole", () => {
    const days = groupByDay(onDay("2026-11-24", 3));
    expect(firstScreen(days)).toBe(days);
  });
});
