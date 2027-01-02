// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddTransactionContext } from "@/lib/add-transaction.js";
import { BottomSlotContext } from "@/lib/bottom-slot.js";
import HomePage from "./HomePage.js";
import { buildHomePeriod, layOutSwipeCard, stubIntersectionObserver } from "./home-test-support.js";

/** The window's width in pixels; a phone unless a test widens it (UI.md 4.8). */
const screenWidth = vi.hoisted(() => ({ px: 390 }));
vi.mock("@/lib/use-media-query.js", () => ({
  useMediaQuery: (query: string) => screenWidth.px >= Number(/\d+/.exec(query)?.[0]),
}));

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
const SWIGGY = tx("t1", FOOD, { payee: "Swiggy" });
const category = (categoryId: string, name: string, spent: number, share: number) => ({
  categoryId,
  name,
  icon: "burger",
  colour: "orange",
  spent,
  share,
});
const bar = (from: string, to: string, spent: number) => ({ from, to, spent });
const HOME = {
  balance: 4_230_000,
  month: "2026-11",
  spent: 1_845_000,
  income: 5_500_000,
  topCategories: [],
  recent: [SWIGGY],
  billsDue: [],
  overdueLending: [],
  hasTransactions: true,
  periods: {
    month: buildHomePeriod({
      spent: 1_845_000,
      bars: [bar("2026-11-01", "2026-11-07", 1_225_000), bar("2026-11-29", "2026-11-30", 0)],
      categories: [category(FOOD, "Food", 620_000, 34), category(SALARY, "Rent", 500_000, 27)],
      otherSpent: 725_000,
      recent: [SWIGGY, tx("t2", SALARY, { type: "income", amount: 5_500_000, date: "2026-11-01" })],
    }),
    week: buildHomePeriod({
      spent: 90_000,
      bars: [bar("2026-11-23", "2026-11-23", 55_000), bar("2026-11-24", "2026-11-24", 35_000)],
      categories: [category(FOOD, "Transport", 90_000, 100)],
      recent: [tx("t3", FOOD, { payee: "Uber", date: "2026-11-23" })],
    }),
    day: buildHomePeriod(),
  },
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
  screenWidth.px = 390;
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
  // The shell's place for the bottom part, which laptops don't have.
  const slot =
    screenWidth.px < 768 ? document.body.appendChild(document.createElement("div")) : null;
  render(
    <QueryClientProvider client={client}>
      <BottomSlotContext.Provider value={slot}>
        <AddTransactionContext.Provider value={openAdd}>
          <RouterProvider router={router} />
        </AddTransactionContext.Provider>
      </BottomSlotContext.Provider>
    </QueryClientProvider>,
  );
  return { openAdd, router };
}

describe("HomePage", () => {
  it("[FR-12.2] shows the first-run empty state, whose button opens the Add sheet", async () => {
    homeReplies = [
      {
        status: 200,
        body: { success: true, data: { ...HOME, recent: [], hasTransactions: false } },
      },
    ];
    const { openAdd } = renderHome();

    expect(await screen.findByText("Let's track your first expense")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Add your first expense" }));

    expect(openAdd).toHaveBeenCalledTimes(1);
  });

  it("[FR-12.3] greets me by my first name", async () => {
    renderHome();

    expect(await screen.findByRole("heading", { level: 1, name: "Hi Save" })).toBeTruthy();
  });

  it("[FR-12.3] shows this month's spending as the hero number, with its bars", async () => {
    renderHome();

    const card = await screen.findByRole("region", { name: "Spending" });
    const hero = within(card).getByText("₹18,450");
    expect(hero.parentElement?.classList.contains("text-display-fit")).toBe(true);
    expect(within(card).getByText("1–7 November: ₹12,250")).toBeTruthy();
    expect(within(card).getByText("29–30 November: ₹0")).toBeTruthy();
  });

  it("[FR-12.3] lists where the month's money went, and the latest with See all", async () => {
    renderHome();

    const where = await screen.findByRole("region", { name: "Where it went" });
    expect(within(where).getByText("34%")).toBeTruthy();
    const rest = within(where).getByText("Everything else").closest("li");
    expect(rest?.textContent).toContain("₹7,250");
    expect(rest?.textContent).toContain("39%");
    const latest = screen.getByRole("region", { name: "Latest" });
    expect(await within(latest).findByText("Today · Food")).toBeTruthy();
    expect(within(latest).getByText("1 Nov 2026")).toBeTruthy();
    expect(within(latest).getByRole("link", { name: "See all" }).getAttribute("href")).toBe(
      "/transactions",
    );
  });

  it("[FR-12.3] a month with nothing spent shows ₹0, not the first-time message", async () => {
    const empty = buildHomePeriod();
    const periods = { month: empty, week: empty, day: empty };
    homeReplies = [{ status: 200, body: { success: true, data: { ...HOME, periods } } }];
    renderHome();

    const card = await screen.findByRole("region", { name: "Spending" });
    expect(within(card).getAllByText("₹0")[0]).toBeTruthy();
    expect(screen.queryByText("Let's track your first expense")).toBeNull();
    expect(screen.queryByRole("region", { name: "Where it went" })).toBeNull();
    expect(screen.getByText("Nothing this month yet.")).toBeTruthy();
  });
});

describe("HomePage periods on a phone", () => {
  const chosen = () =>
    ["Month", "This week", "Today"].filter(
      (name) => screen.getByRole("button", { name }).getAttribute("aria-pressed") === "true",
    );

  it("[FR-12.3] opens on the month, then week, then today; the cards below follow", async () => {
    renderHome();
    await screen.findByText("Spent in November");
    const { swipeTo } = layOutSwipeCard();
    expect(chosen()).toEqual(["Month"]);

    swipeTo(1);
    expect(chosen()).toEqual(["This week"]);
    expect(within(screen.getByRole("region", { name: "Where it went" })).getByText("Transport"));
    expect(within(screen.getByRole("region", { name: "Latest" })).getByText("Uber")).toBeTruthy();

    swipeTo(2);
    expect(chosen()).toEqual(["Today"]);
    expect(screen.queryByText("Uber")).toBeNull();
    expect(screen.getByText("Nothing today yet.")).toBeTruthy();
  });

  it("[FR-12.3] the three dots choose a period without swiping", async () => {
    renderHome();
    await screen.findByText("Spent in November");
    layOutSwipeCard();

    await userEvent.click(screen.getByRole("button", { name: "This week" }));

    expect(chosen()).toEqual(["This week"]);
    expect(screen.getByText("Uber")).toBeTruthy();
  });

  it("[FR-9.13] in hand and the month's income don't change with the period", async () => {
    renderHome();
    const card = await screen.findByRole("region", { name: "In hand now" });
    const before = card.textContent;
    expect(within(card).getByText("₹42,300")).toBeTruthy();
    expect(within(card).getByText("Income in November")).toBeTruthy();
    expect(within(card).getByText("+₹55,000").classList.contains("text-income")).toBe(true);

    layOutSwipeCard().swipeTo(2);

    expect(screen.getByRole("region", { name: "In hand now" }).textContent).toBe(before);
  });

  it("[FR-12.3] the amount moves to the bottom part when the card is out of view", async () => {
    const { setInView } = stubIntersectionObserver();
    renderHome();
    await screen.findByText("Spent in November");
    const bottom = screen.getByRole("region", { name: "Actions" });
    expect(within(bottom).queryByText("₹18,450")).toBeNull();

    act(() => setInView(false));
    expect(within(bottom).getByText("₹18,450")).toBeTruthy();
    expect(within(bottom).getByRole("button", { name: "Add expense" })).toBeTruthy();
    act(() => setInView(true));
    expect(within(bottom).queryByText("₹18,450")).toBeNull();
  });
});

describe("HomePage periods on a laptop", () => {
  it("[FR-12.3] a Month, Week, Day switch replaces swiping", async () => {
    screenWidth.px = 1280;
    renderHome();
    expect(await screen.findByText("Spent in November")).toBeTruthy();
    expect(screen.queryByText("Spent this week")).toBeNull();

    await userEvent.click(screen.getByRole("radio", { name: "Week" }));

    expect(screen.getByText("Spent this week")).toBeTruthy();
    expect(screen.getByText("Tuesday: ₹350")).toBeTruthy();
    expect(screen.getByText("Uber")).toBeTruthy();
  });
});

describe("HomePage top card", () => {
  it("[FR-9.16] [FR-14.2] shows a negative balance with a minus sign, never in the alert colour", async () => {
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
