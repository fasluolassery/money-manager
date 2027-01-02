// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Call, stubApi } from "./goal-test-server.js";
import PlanBillsPage from "./PlanBillsPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const BILLS_CATEGORY = "6730f1a2b3c4d5e6f7a8b902";
const CATEGORIES = [
  {
    id: "6730f1a2b3c4d5e6f7a8b901",
    name: "Food",
    icon: "burger",
    colour: "orange",
    type: "expense",
    builtIn: false,
    version: 1,
  },
  {
    id: BILLS_CATEGORY,
    name: "Bills",
    icon: "receipt",
    colour: "slate",
    type: "expense",
    builtIn: false,
    version: 1,
  },
  {
    id: "6730f1a2b3c4d5e6f7a8b903",
    name: "Salary",
    icon: "briefcase",
    colour: "green",
    type: "income",
    builtIn: false,
    version: 1,
  },
];
const bill = (id: string, name: string, nextDueDate: string, status: string) => ({
  id,
  name,
  amount: 99_900,
  currency: "INR",
  categoryId: BILLS_CATEGORY,
  frequency: "monthly",
  dueDay: Number(nextDueDate.slice(8)),
  nextDueDate,
  paused: status === "paused",
  note: null,
  status,
  version: 1,
});

let calls: Call[];
let bills: object[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  bills = [
    bill("6730f1a2b3c4d5e6f7a8b9e1", "Internet", "2026-11-21", "overdue"),
    bill("6730f1a2b3c4d5e6f7a8b9e2", "Electricity", "2026-11-26", "upcoming"),
    bill("6730f1a2b3c4d5e6f7a8b9e3", "Netflix", "2026-12-20", "later"),
    bill("6730f1a2b3c4d5e6f7a8b9e4", "Insurance", "2026-12-01", "paused"),
  ];
  calls = stubApi({
    "/bills": () => bills,
    "POST /bills": (call) => ({
      ...bill("6730f1a2b3c4d5e6f7a8b9e5", "Gym", "2026-12-01", "later"),
      ...(call.body as object),
    }),
    "/categories": () => CATEGORIES,
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  toast.success.mockReset();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PlanBillsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PlanBillsPage", () => {
  it("[FR-12.6] lists bills next due first, with overdue, upcoming and paused in words", async () => {
    renderPage();

    const list = await screen.findByRole("list", { name: "Bills" });
    const rows = within(list).getAllByRole("link");
    expect(rows.map((row) => row.textContent)).toEqual([
      expect.stringContaining("3 days overdue"),
      expect.stringContaining("in 2 days"),
      expect.stringContaining("20 Dec 2026"),
      expect.stringContaining("Paused"),
    ]);
    expect(rows[0]?.getAttribute("href")).toBe("/plan/bills/6730f1a2b3c4d5e6f7a8b9e1");
    expect(rows[3]?.className).toContain("opacity-60");
  });

  it("[FR-12.6] starts with what is due in the next 14 days, without paused bills", async () => {
    // Overdue and the 14th day count; the 15th and paused ones don't.
    bills.push(
      { ...bill("6730f1a2b3c4d5e6f7a8b9e6", "Rent", "2026-12-08", "later"), amount: 1_200_000 },
      { ...bill("6730f1a2b3c4d5e6f7a8b9e7", "Gas", "2026-12-09", "later"), amount: 90_000 },
    );
    renderPage();

    const total = (await screen.findByText("Due in the next 14 days")).parentElement;
    expect(total?.textContent).toContain("₹13,998");
  });

  it("[FR-7.9] an overdue bill says so in the alert colour", async () => {
    renderPage();

    expect((await screen.findByText("3 days overdue")).classList.contains("text-alert")).toBe(true);
  });

  it("[FR-12.6] shows the empty state when there are no bills", async () => {
    bills = [];
    renderPage();

    expect(
      await screen.findByText("No bills yet. Add one and we'll remind you before it's due."),
    ).toBeTruthy();
  });

  it("[FR-12.6] adds a bill, starting in the Bills category", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /^New$/ }));
    const dialog = await screen.findByRole("dialog", { name: "New bill" });

    await userEvent.type(within(dialog).getByLabelText("Name"), "Gym");
    await userEvent.type(within(dialog).getByLabelText("Amount"), "1500");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Gym saved"));
    const create = calls.find((c) => c.method === "POST");
    expect(create?.body).toMatchObject({
      name: "Gym",
      amount: 150_000,
      categoryId: BILLS_CATEGORY,
      frequency: "monthly",
    });
  });
});
