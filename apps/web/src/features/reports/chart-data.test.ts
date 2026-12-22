import type { CategoryId, Month, Paise, ReportsSummaryResponse } from "@money-manager/shared";
import { describe, expect, it } from "vitest";
import { EVERYTHING_ELSE, pieSlices, trendLabel } from "./chart-data.js";

type Row = ReportsSummaryResponse["categories"][number];
const row = (index: number, spent: number): Row => ({
  categoryId: String(index).padStart(24, "0") as CategoryId,
  name: `Category ${index}`,
  emoji: "🏷️",
  spent: spent as Paise,
  share: 0,
});
const month = (value: string) => value as Month;

describe("pieSlices", () => {
  it("[FR-5.14] gives each of up to 8 categories its own slice in palette order", () => {
    const slices = pieSlices([row(1, 500), row(2, 300)]);
    expect(slices.map((s) => [s.name, s.spent, s.fill])).toEqual([
      ["Category 1", 500, "var(--chart-1)"],
      ["Category 2", 300, "var(--chart-2)"],
    ]);
  });

  it("[FR-5.14] groups the categories beyond the 8 largest as 'Everything else'", () => {
    const rows = Array.from({ length: 10 }, (_, i) => row(i + 1, 1000 - i * 10));
    const slices = pieSlices(rows);
    expect(slices).toHaveLength(9);
    expect(slices[7]).toMatchObject({ name: "Category 8", fill: "var(--chart-8)" });
    expect(slices.at(-1)).toMatchObject({
      name: EVERYTHING_ELSE,
      spent: 920 + 910,
      fill: "var(--text-muted)",
    });
    expect(slices.reduce((total, s) => total + s.spent, 0)).toBe(
      rows.reduce((t, r) => t + r.spent, 0),
    );
  });
});

describe("trendLabel", () => {
  it("[FR-5.15] shows short month names, with the year when the months span two years", () => {
    const sameYear = [month("2026-06"), month("2026-11")];
    const twoYears = [month("2026-09"), month("2027-02")];
    expect(trendLabel(month("2026-11"), sameYear)).toBe("Nov");
    expect(trendLabel(month("2027-02"), twoYears)).toBe("Feb '27");
    expect(trendLabel(month("2026-09"), sameYear)).toBe("Sep");
  });
});
