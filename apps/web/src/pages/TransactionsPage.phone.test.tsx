// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Loaded up front: the page loads it on demand, and compiling it mid-test can outlast a wait.
import "@/features/transactions/components/EditTransactionForm.js";
import TransactionsPage from "./TransactionsPage.js";
import {
  BILLS,
  type Call,
  stubTransactionsApi,
  transaction,
} from "./transactions/transactions-test-server.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => false }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const SWIGGY = transaction("6730f1a2b3c4d5e6f7a8b9a1", "2026-11-24", {
  payee: "Swiggy",
  note: "Dinner",
});
const POWER = transaction("6730f1a2b3c4d5e6f7a8b9a3", "2026-11-23", {
  categoryId: BILLS,
  payee: "Electricity",
  source: { kind: "bill" },
});

let calls: Call[];
let items: object[];
const sent = (method: string) => calls.filter((call) => call.method === method);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  // jsdom lays nothing out; a row is as wide as a phone's card.
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
  items = [SWIGGY, POWER];
  calls = stubTransactionsApi((call) => {
    if (call.method === "GET" && call.url === "/api/v1/transactions")
      return { items, nextCursor: null };
    if (call.method === "PATCH") return { ...SWIGGY, ...(call.body as object), version: 2 };
    if (call.method === "DELETE") {
      items = [];
      return { ...SWIGGY, version: 2, deletedAt: "2026-11-24T10:00:00Z" };
    }
    if (call.method === "POST") return { ...SWIGGY, version: 3 };
    return undefined;
  });
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <MemoryRouter>
        <TransactionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  toast.success.mockReset();
});

async function openExpense() {
  await userEvent.click(await screen.findByRole("button", { name: /Swiggy/ }));
  const page = within(await screen.findByRole("dialog", { name: "Edit transaction" }));
  await page.findByLabelText("Amount");
  return page;
}

describe("one expense on a phone", () => {
  it("[FR-5.1] the button says Change amount, then Save changes after any change", async () => {
    const page = await openExpense();
    expect(page.queryByRole("button", { name: "Save changes" })).toBeNull();
    await userEvent.type(page.getByLabelText("Note"), "!");
    expect(page.queryByRole("button", { name: "Change amount" })).toBeNull();
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Expense updated"));
    expect(sent("PATCH")[0]?.body).toMatchObject({ note: "Dinner!", payee: "Swiggy", version: 1 });
  });

  it("[FR-5.1] Change amount opens the app's keypad, and Done closes it", async () => {
    const page = await openExpense();
    expect(page.queryByRole("group", { name: "Keypad" })).toBeNull();
    await userEvent.click(page.getByRole("button", { name: "Change amount" }));
    expect(document.activeElement).toBe(page.getByLabelText("Amount"));
    await userEvent.click(page.getByRole("button", { name: "Done" }));
    expect(page.queryByRole("group", { name: "Keypad" })).toBeNull();

    await userEvent.click(page.getByRole("button", { name: "Change amount" }));
    await userEvent.click(page.getByRole("button", { name: "5" }));
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(sent("PATCH")[0]?.body).toMatchObject({ amount: 350_500 }));
  });

  it("[FR-4.4] another type needs one of its own categories", async () => {
    const page = await openExpense();
    expect(page.getByRole("button", { name: "Category Food" })).toBeTruthy();
    await userEvent.click(page.getByRole("radio", { name: "Income" }));
    expect(page.getByText("Pick a category to save")).toBeTruthy();
    expect(page.getByLabelText("Paid by")).toBeTruthy();
    await userEvent.click(await page.findByRole("button", { name: "Salary" }));
    await userEvent.click(page.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(sent("PATCH")[0]?.body).toMatchObject({ type: "income" }));
  });

  it("[FR-4.11] the date opens a calendar without future days", async () => {
    const page = await openExpense();
    await userEvent.click(page.getByRole("button", { name: "Date Today" }));
    const tomorrow = await screen.findByRole("button", { name: /November 25th, 2026/ });
    expect(tomorrow.hasAttribute("disabled")).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: /November 23rd, 2026/ }));
    expect(page.getByRole("button", { name: "Date Yesterday" })).toBeTruthy();
  });
});

describe("swiping a row", () => {
  async function swipe(name: RegExp, by: number, pointerType = "touch") {
    const row = await screen.findByRole("button", { name });
    const at = (clientX: number) => ({
      clientX,
      clientY: 10,
      pointerType,
      pointerId: 1,
      isPrimary: true,
    });
    fireEvent.pointerDown(row, at(280));
    fireEvent.pointerMove(row, at(280 - by / 2));
    fireEvent.pointerMove(row, at(280 - by));
    fireEvent.pointerUp(row, at(280 - by));
    fireEvent.click(row);
  }

  it("[FR-5.1] past 40% of its width deletes it, with Undo", async () => {
    await swipe(/Swiggy/, 130);
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith(
        "Moved to Trash",
        expect.objectContaining({ action: expect.objectContaining({ label: "Undo" }) }),
      ),
    );
    expect(sent("DELETE")[0]?.url).toBe(`/api/v1/transactions/${SWIGGY.id}`);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("[FR-5.1] Undo says it restored the row, though the list is empty by then", async () => {
    await screen.findByRole("button", { name: /Swiggy/ });
    await swipe(/Swiggy/, 130);
    await waitFor(() => expect(screen.queryByRole("button", { name: /Swiggy/ })).toBeNull());
    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    const [, options] = toast.success.mock.calls[0] as [
      string,
      { action: { onClick: () => void } },
    ];
    options.action.onClick();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Restored"));
  });

  it("[FR-5.1] a short swipe neither deletes nor opens it", async () => {
    await swipe(/Swiggy/, 100);
    expect(sent("DELETE")).toHaveLength(0);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("[FR-5.1] a bill payment can't be swiped away", async () => {
    await swipe(/Electricity/, 200);
    expect(sent("DELETE")).toHaveLength(0);
  });
});
