// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "./HomePage.js";
import { buildHomePeriods } from "./home-test-support.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => false }));

const record = (id: string, person: string, direction: string, dueDate: string) => ({
  id,
  person,
  direction,
  amount: 500_000,
  currency: "INR",
  date: "2026-11-01",
  dueDate,
  note: null,
  transactionId: "6730f1a2b3c4d5e6f7a8b900",
  totalRepaid: 300_000,
  remaining: 200_000,
  status: "overdue",
  settledAt: null,
  repayments: [],
  version: 1,
});
const RAHUL = record("6730f1a2b3c4d5e6f7a8b9d1", "Rahul", "lent", "2026-11-17");
const VIKRAM = record("6730f1a2b3c4d5e6f7a8b9d2", "Vikram", "borrowed", "2026-11-23");

const TRANSACTION = {
  id: "t1",
  type: "expense",
  amount: 35_000,
  currency: "INR",
  categoryId: "6730f1a2b3c4d5e6f7a8b901",
  date: "2026-11-24",
  payee: null,
  note: null,
  source: { kind: "manual" },
  version: 1,
};

let overdueLending: object[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  overdueLending = [RAHUL, VIKRAM];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      let data: unknown = null;
      if (url.endsWith("/home"))
        data = {
          balance: 0,
          month: "2026-11",
          spent: 0,
          income: 0,
          topCategories: [],
          recent: [TRANSACTION],
          billsDue: [],
          overdueLending,
          periods: buildHomePeriods([TRANSACTION]),
          hasTransactions: true,
        };
      else if (url.endsWith("/categories")) data = [];
      else if (url.endsWith("/me")) data = { name: "Save Kumar", timezone: "Asia/Kolkata" };
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function renderHome() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/", element: <HomePage /> }]);
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("HomePage overdue lending", () => {
  it("[FR-12.3] [FR-8.7] lists overdue records with who owes whom, what's left and how late", async () => {
    renderHome();

    const card = await screen.findByRole("region", { name: "Overdue lending" });
    const links = within(card).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      `/plan/lending/${RAHUL.id}`,
      `/plan/lending/${VIKRAM.id}`,
    ]);
    expect(within(links[0] as HTMLElement).getByText("Rahul owes you")).toBeTruthy();
    expect(within(links[1] as HTMLElement).getByText("You owe Vikram")).toBeTruthy();
    expect(within(card).getAllByText("₹2,000")).toHaveLength(2);
    const late = within(card).getByText("7 days overdue");
    expect(late.classList.contains("text-alert")).toBe(true);
    expect(within(card).getByText("1 day overdue")).toBeTruthy();
  });

  it("[FR-12.3] hides the card when nothing is overdue", async () => {
    overdueLending = [];
    renderHome();

    expect(await screen.findByRole("region", { name: "Latest" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Overdue lending" })).toBeNull();
  });
});
