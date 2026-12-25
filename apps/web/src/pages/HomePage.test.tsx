// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddTransactionContext } from "@/lib/add-transaction.js";
import HomePage from "./HomePage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => false }));

const FOOD = "6730f1a2b3c4d5e6f7a8b901";
const SALARY = "6730f1a2b3c4d5e6f7a8b902";
const tx = (id: string, categoryId: string, extra: object) => ({
  id,
  type: "expense",
  amount: 35_000,
  currency: "INR",
  categoryId,
  date: "2026-11-24",
  payee: null,
  note: null,
  source: { kind: "manual" },
  version: 1,
  ...extra,
});
const HOME = {
  balance: 4_230_000,
  month: "2026-11",
  spent: 1_845_000,
  income: 5_500_000,
  topCategories: [
    { categoryId: FOOD, name: "Food", icon: "burger", colour: "orange", spent: 620_000, share: 34 },
    {
      categoryId: SALARY,
      name: "Rent",
      icon: "house",
      colour: "violet",
      spent: 500_000,
      share: 27,
    },
  ],
  recent: [
    tx("t1", FOOD, { payee: "Swiggy" }),
    tx("t2", SALARY, { type: "income", amount: 5_500_000, date: "2026-11-01" }),
  ],
  billsDue: [],
  overdueLending: [],
};
const CATEGORIES = [
  {
    id: FOOD,
    name: "Food",
    icon: "burger",
    colour: "orange",
    type: "expense",
    builtIn: false,
    version: 1,
  },
  {
    id: SALARY,
    name: "Salary",
    icon: "briefcase",
    colour: "green",
    type: "income",
    builtIn: false,
    version: 1,
  },
];

type Reply = { status: number; body: unknown };
let homeReplies: Reply[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  homeReplies = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      let reply: Reply = { status: 200, body: { success: true, data: null } };
      if (url.endsWith("/home"))
        reply = homeReplies.shift() ?? { status: 200, body: { success: true, data: HOME } };
      else if (url.endsWith("/categories"))
        reply = { status: 200, body: { success: true, data: CATEGORIES } };
      else if (url.endsWith("/me"))
        reply = {
          status: 200,
          body: { success: true, data: { name: "Save Kumar", timezone: "Asia/Kolkata" } },
        };
      return { ok: reply.status < 400, status: reply.status, json: async () => reply.body };
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function renderHome(openAdd = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    { path: "/", element: <HomePage /> },
    { path: "/reports", element: <p>Reports page</p> },
  ]);
  render(
    <QueryClientProvider client={client}>
      <AddTransactionContext.Provider value={openAdd}>
        <RouterProvider router={router} />
      </AddTransactionContext.Provider>
    </QueryClientProvider>,
  );
  return { openAdd, router };
}

describe("HomePage", () => {
  it("[FR-12.2] shows the first-run empty state, whose button opens the Add sheet", async () => {
    homeReplies = [{ status: 200, body: { success: true, data: { ...HOME, recent: [] } } }];
    const { openAdd } = renderHome();

    expect(await screen.findByText("Let's track your first expense")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Add your first expense" }));

    expect(openAdd).toHaveBeenCalledTimes(1);
  });

  it("[FR-12.3] greets me by my first name", async () => {
    renderHome();

    expect(await screen.findByRole("heading", { level: 1, name: "Hi Save" })).toBeTruthy();
  });

  it("[FR-12.3] shows the balance, this month's spending as the hero number, and income", async () => {
    renderHome();

    expect(await screen.findByText("Spent in November")).toBeTruthy();
    const hero = screen.getByText("₹18,450");
    expect(hero.parentElement?.classList.contains("text-display")).toBe(true);
    expect(screen.getByText("₹42,300")).toBeTruthy();
    const card = screen.getByRole("link", { name: /Spent in November/ });
    expect(within(card).getByText("+₹55,000").classList.contains("text-income")).toBe(true);
  });

  it("[FR-12.3] lists the top categories and the recent transactions with See all", async () => {
    renderHome();

    const top = await screen.findByRole("region", { name: "Top categories" });
    expect(within(top).getByText("34%")).toBeTruthy();
    const recent = screen.getByRole("region", { name: "Recent" });
    expect(await within(recent).findByText("Today · Food")).toBeTruthy();
    expect(within(recent).getByText("Swiggy")).toBeTruthy();
    expect(within(recent).getByText("1 Nov 2026 · Salary")).toBeTruthy();
    expect(within(recent).getByRole("link", { name: "See all" }).getAttribute("href")).toBe(
      "/transactions",
    );
  });
});

describe("HomePage top card", () => {
  it("[FR-9.16] shows a negative balance with a minus sign, never in the alert colour", async () => {
    homeReplies = [{ status: 200, body: { success: true, data: { ...HOME, balance: -200_000 } } }];
    renderHome();

    const amount = await screen.findByText("−₹2,000");
    expect(amount.classList.contains("text-text")).toBe(true);
    expect(amount.classList.contains("text-alert")).toBe(false);
  });

  it("opens Reports for this month when tapped (UI.md flow 2.7)", async () => {
    const { router } = renderHome();

    await userEvent.click(await screen.findByRole("link", { name: /Spent in November/ }));

    expect(await screen.findByText("Reports page")).toBeTruthy();
    expect(router.state.location.search).toBe("?month=2026-11");
  });

  it("shows an error with Retry and the request id, and recovers on Retry (UI.md 5.1)", async () => {
    const error = {
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Oops", requestId: "req-1" },
    };
    homeReplies = [{ status: 500, body: error }];
    renderHome();

    expect(await screen.findByText("Request ID: req-1")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("Spent in November")).toBeTruthy();
  });
});
