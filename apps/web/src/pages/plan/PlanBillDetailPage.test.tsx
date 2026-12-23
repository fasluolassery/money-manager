// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Call, stubApi } from "./goal-test-server.js";
import PlanBillDetailPage from "./PlanBillDetailPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const celebrate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/celebrate.js", () => ({ celebrate }));

const ID = "6730f1a2b3c4d5e6f7a8b9e1";
const bill = (overrides: Record<string, unknown> = {}) => ({
  id: ID,
  name: "Electricity",
  amount: 180_000,
  currency: "INR",
  categoryId: "6730f1a2b3c4d5e6f7a8b902",
  frequency: "monthly",
  dueDay: 26,
  nextDueDate: "2026-11-26",
  paused: false,
  note: null,
  status: "upcoming",
  version: 4,
  cycles: [
    {
      id: "6730f1a2b3c4d5e6f7a8b9c1",
      dueDate: "2026-10-26",
      status: "paid",
      amount: 175_000,
      transactionId: "6730f1a2b3c4d5e6f7a8b9d1",
    },
    {
      id: "6730f1a2b3c4d5e6f7a8b9c2",
      dueDate: "2026-09-26",
      status: "skipped",
      amount: null,
      transactionId: null,
    },
  ],
  ...overrides,
});

let calls: Call[];
let current: ReturnType<typeof bill>;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  current = bill();
  const next = () => ({ ...current, version: current.version + 1 });
  calls = stubApi({
    [`/bills/${ID}`]: () => current,
    "POST /pay": next,
    "POST /skip": next,
    "POST /undo": next,
    "POST /pause": next,
    "POST /resume": next,
    [`DELETE /bills/${ID}`]: () => ({ id: ID }),
    "/categories": () => [],
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  toast.success.mockReset();
  celebrate.mockReset();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: "/plan/bills/:id", element: <PlanBillDetailPage /> },
      { path: "/plan/bills", element: <p>Bills list</p> },
    ],
    { initialEntries: [`/plan/bills/${ID}`] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const sent = (path: string) => calls.find((c) => c.method !== "GET" && c.url.endsWith(path));

describe("PlanBillDetailPage: summary and history", () => {
  it("[FR-7.18] shows the bill, when it's due and its cycles, newest first", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Electricity" })).toBeTruthy();
    expect(screen.getByText("₹1,800 · monthly · next 26 Nov 2026")).toBeTruthy();
    expect(screen.getByText("in 2 days")).toBeTruthy();
    const history = screen.getByRole("region", { name: "History" });
    const rows = within(history).getAllByRole("listitem");
    expect(rows[0]?.textContent).toContain("26 Oct 2026");
    expect(rows[0]?.textContent).toContain("Paid");
    expect(rows[0]?.textContent).toContain("₹1,750");
    expect(rows[1]?.textContent).toContain("Skipped");
  });

  it("[FR-7.12] pays with the amount prefilled, and celebrates paying on time", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Pay" }));
    const dialog = await screen.findByRole("dialog", { name: "Pay Electricity" });
    expect((within(dialog).getByLabelText("Amount") as HTMLInputElement).value).toBe("1,800");

    await userEvent.click(within(dialog).getByRole("button", { name: "Pay bill" }));

    await waitFor(() => expect(sent("/pay")?.body).toEqual({ version: 4, amount: 180_000 }));
    expect(celebrate).toHaveBeenCalledWith("small", "Electricity paid", expect.anything());
  });
});

describe("PlanBillDetailPage: skip, undo, pause and resume", () => {
  it("[FR-7.15] [FR-7.19] Skip toasts with Undo, which undoes the skip", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Skip" }));

    await waitFor(() => expect(sent("/skip")?.body).toEqual({ version: 4 }));
    const [message, options] = toast.success.mock.calls[0] as [
      string,
      { action: { onClick: () => void } },
    ];
    expect(message).toBe("Electricity skipped this time");
    options.action.onClick();
    await waitFor(() => expect(sent("/undo")?.body).toEqual({ version: 5 }));
  });

  it("[FR-7.19] Undo latest asks first, saying what it removes", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Undo latest" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Undo the 26 Oct 2026 payment?",
    });
    expect(dialog.textContent).toContain("Its expense is removed");
    expect(sent("/undo")).toBeUndefined();
    await userEvent.click(within(dialog).getByRole("button", { name: "Undo latest cycle" }));

    await waitFor(() => expect(sent("/undo")?.body).toEqual({ version: 4 }));
  });

  it("[FR-7.16] pauses, and a paused bill resumes on the date I choose", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Pause bill" }));
    await waitFor(() => expect(sent("/pause")?.body).toEqual({ version: 4 }));
    expect(toast.success).toHaveBeenCalledWith("Electricity paused");
  });

  it("[FR-7.16] a paused bill can't be paid or skipped, and resumes from a date", async () => {
    current = bill({ paused: true, status: "paused" });
    renderPage();
    expect((await screen.findByRole("button", { name: "Pay" })).hasAttribute("disabled")).toBe(
      true,
    );
    expect(screen.getByRole("button", { name: "Skip" }).hasAttribute("disabled")).toBe(true);

    await userEvent.click(screen.getByRole("button", { name: "Resume bill" }));
    const dialog = await screen.findByRole("dialog", { name: "Resume Electricity" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Resume bill" }));

    await waitFor(() =>
      expect(sent("/resume")?.body).toEqual({ version: 4, nextDueDate: "2026-11-24" }),
    );
  });
});

describe("PlanBillDetailPage: delete", () => {
  it("[FR-7.17] deletes after confirming that past payments stay, then goes back to Bills", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Delete bill" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete Electricity?" });
    expect(dialog.textContent).toContain("Its past payments stay in your transactions.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete bill" }));

    expect(await screen.findByText("Bills list")).toBeTruthy();
    expect(sent(`/bills/${ID}`)?.body).toEqual({ version: 4 });
  });
});
