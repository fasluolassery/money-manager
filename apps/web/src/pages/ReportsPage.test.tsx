// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import ReportsPage from "./ReportsPage.js";

const FOOD = "6730f1a2b3c4d5e6f7a8b901";
const RENT = "6730f1a2b3c4d5e6f7a8b902";
const TRANSPORT = "6730f1a2b3c4d5e6f7a8b903";
const summary = (month: string) => ({
  month,
  firstMonth: "2026-10",
  lastMonth: "2026-11",
  spent: 1_580_000,
  income: 5_600_000,
  leftOver: 4_020_000,
  categories: [
    { categoryId: FOOD, name: "Food", icon: "burger", colour: "orange", spent: 670_000, share: 42 },
    { categoryId: RENT, name: "Rent", icon: "house", colour: "violet", spent: 500_000, share: 32 },
  ],
});
const COMPARISON = {
  month: "2026-11",
  current: { from: "2026-11-01", to: "2026-11-24" },
  previous: { from: "2026-10-01", to: "2026-10-24" },
  categories: [
    {
      categoryId: FOOD,
      name: "Food",
      icon: "burger",
      colour: "orange",
      spent: 670_000,
      previousSpent: 580_000,
      change: 90_000,
    },
    {
      categoryId: RENT,
      name: "Rent",
      icon: "house",
      colour: "violet",
      spent: 500_000,
      previousSpent: 500_000,
      change: 0,
    },
    {
      categoryId: TRANSPORT,
      name: "Transport",
      icon: "bus",
      colour: "blue",
      spent: 0,
      previousSpent: 10_000,
      change: -10_000,
    },
  ],
};
const TREND = {
  months: ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"].map((month, i) => ({
    month,
    spent: i * 100_000,
  })),
};

let requested: string[];

class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

// The page loads its charts lazily (DESIGN 8.10). Loading the chart library here keeps that time
// out of the first test that waits for a chart.
beforeAll(async () => {
  await import("@/features/reports/components/SpendingPie.js");
  await import("@/features/reports/components/TrendBars.js");
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  requested = [];
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      requested.push(url);
      const query = new URL(url, "http://localhost").searchParams;
      let data: unknown = { timezone: "Asia/Kolkata" };
      if (url.includes("/reports/summary")) data = summary(query.get("month") ?? "");
      else if (url.includes("/reports/comparison")) data = COMPARISON;
      else if (url.includes("/reports/trend")) data = TREND;
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function renderReports(path = "/reports") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/reports", element: <ReportsPage /> }], {
    initialEntries: [path],
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

describe("ReportsPage", () => {
  it("[FR-12.5] [FR-5.11] [FR-5.12] [FR-5.16] shows the API's numbers for the month", async () => {
    renderReports("/reports?month=2026-11");

    // Once in the totals and once in the middle of the pie.
    await vi.waitFor(() => expect(screen.getAllByText("₹15,800")).toHaveLength(2));
    expect(screen.getByText("+₹56,000")).toBeTruthy();
    expect(screen.getByText("+₹40,200")).toBeTruthy();
    const list = screen.getByRole("region", { name: "By category" });
    expect(within(list).getByText("42%")).toBeTruthy();
    expect(await within(list).findByText("₹900")).toBeTruthy();
    expect(within(list).getByText("Same as last month")).toBeTruthy();
  });

  it("[FR-5.16] lists a category with spending only last month, last and at ₹0", async () => {
    renderReports("/reports?month=2026-11");

    const list = await screen.findByRole("region", { name: "By category" });
    await within(list).findByText("Transport");
    const rows = within(list).getAllByRole("listitem");
    expect(rows.map((row) => row.textContent)).toEqual([
      "Food42%₹6,700Up ₹900",
      "Rent32%₹5,000Same as last month",
      "Transport0%₹0Down ₹100",
    ]);
  });

  it("[FR-5.14] [FR-5.15] gives the trend chart a text version", async () => {
    renderReports("/reports?month=2026-11");

    expect(await screen.findByText("November 2026: ₹5,000")).toBeTruthy();
    expect(screen.getByText("June 2026: ₹0")).toBeTruthy();
  });
});

describe("ReportsPage month and Lending", () => {
  it("[FR-5.13] moves between months and stops at the first and last month with data", async () => {
    const router = renderReports();

    const next = await screen.findByRole("button", { name: "Next month" });
    expect(next.hasAttribute("disabled")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Previous month" }));

    expect(await screen.findByText("October 2026")).toBeTruthy();
    expect(router.state.location.search).toBe("?month=2026-10");
    expect(screen.getByRole("button", { name: "Previous month" }).hasAttribute("disabled")).toBe(
      true,
    );
  });

  it("[FR-8.15] [FR-9.22] the Lending toggle and the month survive a refresh", async () => {
    const router = renderReports("/reports?month=2026-10");
    await userEvent.click(await screen.findByRole("switch", { name: "Lending" }));
    expect(router.state.location.search).toBe("?month=2026-10&lending=off");
    await vi.waitFor(() =>
      expect(
        requested.some((url) => url.includes("summary?month=2026-10&includeLending=false")),
      ).toBe(true),
    );

    // A refresh starts again from the same URL.
    screen.getByText("October 2026");
    requested = [];
    renderReports("/reports?month=2026-10&lending=off");
    await vi.waitFor(() =>
      expect(
        requested.some((url) => url.includes("summary?month=2026-10&includeLending=false")),
      ).toBe(true),
    );
    expect(requested.some((url) => url.includes("trend?months=6&includeLending=false"))).toBe(true);
  });
});
