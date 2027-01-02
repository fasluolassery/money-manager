// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "./HomePage.js";
import { buildHomePeriods } from "./home-test-support.js";

/** The window's width in pixels; the medium layout unless a test widens it (UI.md 4.8). */
const screenWidth = vi.hoisted(() => ({ px: 800 }));
vi.mock("@/lib/use-media-query.js", () => ({
  useMediaQuery: (query: string) => screenWidth.px >= Number(/\d+/.exec(query)?.[0]),
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const BILLS = "6730f1a2b3c4d5e6f7a8b901";
const bill = (id: string, name: string, nextDueDate: string, status: string) => ({
  id,
  name,
  amount: 180_000,
  currency: "INR",
  categoryId: BILLS,
  frequency: "monthly",
  dueDay: Number(nextDueDate.slice(8)),
  nextDueDate,
  paused: false,
  note: null,
  status,
  version: 1,
});
const ELECTRICITY = bill("6730f1a2b3c4d5e6f7a8b9e1", "Electricity", "2026-11-26", "upcoming");
const INTERNET = bill("6730f1a2b3c4d5e6f7a8b9e2", "Internet", "2026-11-21", "overdue");
const TRANSACTION = {
  id: "t1",
  type: "expense",
  amount: 35_000,
  currency: "INR",
  categoryId: BILLS,
  date: "2026-11-24",
  payee: null,
  note: null,
  source: { kind: "manual" },
  version: 1,
};
const home = (billsDue: object[]) => ({
  balance: 0,
  month: "2026-11",
  spent: 0,
  income: 0,
  topCategories: [],
  recent: [TRANSACTION],
  billsDue,
  overdueLending: [],
  periods: buildHomePeriods([TRANSACTION]),
  hasTransactions: true,
});
const CATEGORIES = [
  {
    id: BILLS,
    name: "Bills",
    icon: "receipt",
    colour: "slate",
    type: "expense",
    builtIn: false,
    version: 1,
  },
];

type Call = { url: string; method: string; body: unknown };
let calls: Call[];
let billsDue: object[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  calls = [];
  billsDue = [INTERNET, ELECTRICITY];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      calls.push({ url, method, body: init.body ? JSON.parse(String(init.body)) : undefined });
      let data: unknown = null;
      if (url.endsWith("/home")) data = home(billsDue);
      else if (url.endsWith("/categories")) data = CATEGORIES;
      else if (url.endsWith("/me")) data = { name: "Save Kumar", timezone: "Asia/Kolkata" };
      else if (url.endsWith("/pay")) {
        billsDue = [INTERNET];
        data = { ...ELECTRICITY, nextDueDate: "2026-12-26", status: "later", version: 2 };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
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

describe("HomePage bills due", () => {
  it("[FR-12.3] [FR-7.8] [FR-7.9] lists bills due with when, overdue in the alert colour", async () => {
    renderHome();

    const card = await screen.findByRole("region", { name: "Bills due" });
    const overdue = within(card).getByText("3 days overdue");
    expect(overdue.classList.contains("text-alert")).toBe(true);
    expect(within(card).getByText("in 2 days").classList.contains("text-alert")).toBe(false);
    expect(
      within(card)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Pay Internet", "Pay Electricity"]);
  });

  it("[FR-12.3] hides the card when nothing is due", async () => {
    billsDue = [];
    renderHome();

    expect(await screen.findByRole("region", { name: "Latest" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Bills due" })).toBeNull();
  });

  it("[FR-7.11] [FR-7.12] pays from Home with the amount prefilled, and the bill leaves the card", async () => {
    renderHome();

    await userEvent.click(await screen.findByRole("button", { name: "Pay Electricity" }));
    const dialog = await screen.findByRole("dialog", { name: "Pay Electricity" });
    const amount = within(dialog).getByLabelText("Amount") as HTMLInputElement;
    expect(amount.value).toBe("1,800");
    await userEvent.clear(amount);
    await userEvent.type(amount, "1750");
    await userEvent.click(within(dialog).getByRole("button", { name: "Pay bill" }));

    await waitFor(() => expect(screen.queryByText("Electricity")).toBeNull());
    expect(calls.find((c) => c.url.endsWith("/pay"))).toMatchObject({
      method: "POST",
      body: { version: 1, amount: 175_000 },
    });
    expect(toast.success).toHaveBeenCalledWith(
      "Electricity paid",
      expect.objectContaining({ icon: expect.anything() }),
    );
    expect(screen.getByText("Internet")).toBeTruthy();
  });

  it("[FR-7.11] paying an overdue bill toasts without the check mark (UI.md 6.4)", async () => {
    renderHome();

    await userEvent.click(await screen.findByRole("button", { name: "Pay Internet" }));
    const dialog = await screen.findByRole("dialog", { name: "Pay Internet" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Pay bill" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(toast.success).toHaveBeenCalledWith(
      "Internet paid",
      expect.not.objectContaining({ icon: expect.anything() }),
    );
  });
});

describe("HomePage: the order of the cards", () => {
  afterEach(() => {
    screenWidth.px = 800;
  });
  const headings = async () => {
    await screen.findByRole("heading", { name: "Bills due" });
    return screen.getAllByRole("heading", { level: 2 }).map((heading) => heading.textContent);
  };

  it("[FR-12.3] puts bills due before the latest in one column", async () => {
    renderHome();
    expect(await headings()).toEqual(["Bills due", "Latest"]);
  });

  it("[FR-3.3] [FR-12.3] leads the wide layout's second column with bills due", async () => {
    screenWidth.px = 1024;
    renderHome();
    expect(await headings()).toEqual(["Bills due", "Latest"]);
  });
});
