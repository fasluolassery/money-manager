// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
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

// The medium layout (UI.md 4.8); the wide one has its own tests.
vi.mock("@/lib/use-media-query.js", () => ({
  useMediaQuery: (query: string) => query === "(min-width: 768px)",
}));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const SWIGGY = transaction("6730f1a2b3c4d5e6f7a8b9a1", "2026-11-24", { payee: "Swiggy" });
const SALARY = transaction("6730f1a2b3c4d5e6f7a8b9a2", "2026-11-24", {
  type: "income",
  amount: 5_000_000,
  categoryId: "6730f1a2b3c4d5e6f7a8b903",
  payee: "Acme",
});
const POWER = transaction("6730f1a2b3c4d5e6f7a8b9a3", "2026-11-23", {
  amount: 180_000,
  categoryId: BILLS,
  payee: "Electricity",
  source: { kind: "bill" },
});
const OLDER = transaction("6730f1a2b3c4d5e6f7a8b9a4", "2026-11-02", { payee: "Uber" });

let calls: Call[];

function routes(call: Call) {
  if (call.method === "GET" && call.url === "/api/v1/transactions")
    return { items: [SWIGGY, SALARY, POWER], nextCursor: "page-2" };
  if (call.method === "GET" && call.url === "/api/v1/transactions?cursor=page-2")
    return { items: [POWER, OLDER], nextCursor: null };
  if (call.method === "PATCH") return { ...SWIGGY, ...(call.body as object), version: 2 };
  if (call.method === "DELETE") return { ...SWIGGY, version: 2, deletedAt: "2026-11-24T10:00:00Z" };
  if (call.method === "POST") return { ...SWIGGY, version: 3 };
  return undefined;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  calls = stubTransactionsApi(routes);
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
        <TransactionsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TransactionsPage: the list", () => {
  it("[FR-12.4] each day is a card with its total, and badges a bill payment", async () => {
    renderPage();

    const today = await screen.findByRole("region", { name: "Today" });
    expect(within(today).getByText("₹350 spent")).toBeTruthy();
    expect(within(today).getByText("Swiggy")).toBeTruthy();
    expect(within(today).getByText("Acme")).toBeTruthy();
    const yesterday = screen.getByRole("region", { name: "Yesterday" });
    expect(within(yesterday).getByText("₹1,800 spent")).toBeTruthy();
    expect(within(yesterday).getByText("Bill")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Trash" }).getAttribute("href")).toBe(
      "/transactions/trash",
    );
  });

  it("[FR-5.1] loading more adds the next page with no duplicates", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Load more" }));

    const older = await screen.findByRole("region", { name: "2 Nov 2026" });
    expect(within(older).getByText("Uber")).toBeTruthy();
    expect(screen.getAllByText("Electricity")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("[FR-12.4] shows the empty state when there are no transactions", async () => {
    calls = stubTransactionsApi(() => undefined);
    renderPage();

    expect(
      await screen.findByText("Nothing here yet. Your expenses will show up here."),
    ).toBeTruthy();
  });
});

describe("TransactionsPage: edit and delete", () => {
  it("[FR-5.1] [FR-4.4] edits a manual transaction in the prefilled form", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /Swiggy/ }));
    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" });
    const amount = await within(dialog).findByLabelText("Amount");
    expect((amount as HTMLInputElement).value).toBe("350");

    await userEvent.clear(amount);
    await userEvent.type(amount, "400");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Expense updated"));
    const patch = calls.find((c) => c.method === "PATCH");
    expect(patch?.url).toBe(`/api/v1/transactions/${SWIGGY.id}`);
    expect(patch?.body).toMatchObject({
      version: 1,
      amount: 40_000,
      categoryId: SWIGGY.categoryId,
    });
  });

  it("[FR-5.1] [D-15] Delete moves it to the Trash, and Undo restores it", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /Swiggy/ }));
    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" });

    await userEvent.click(await within(dialog).findByRole("button", { name: "Delete" }));

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Moved to Trash", expect.anything()),
    );
    expect(calls.find((c) => c.method === "DELETE")?.body).toEqual({ version: 1 });
    const [, options] = toast.success.mock.calls[0] as [
      string,
      { action: { onClick: () => void } },
    ];
    options.action.onClick();
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Restored"));
    const restore = calls.find((c) => c.method === "POST");
    expect(restore?.url).toBe(`/api/v1/transactions/${SWIGGY.id}/restore`);
    expect(restore?.body).toEqual({ version: 2 });
  });

  it("[FR-5.1] opens a bill payment read-only", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Electricity/ }));

    const dialog = await screen.findByRole("dialog", { name: "Bill payment" });
    expect(within(dialog).getByText(/To change or undo it/)).toBeTruthy();
    expect(within(dialog).queryByRole("button", { name: /Change|Delete|Save/ })).toBeNull();
    const link = within(dialog).getByRole("link", { name: "Open Bills" });
    expect(link.getAttribute("href")).toBe("/plan/bills");
  });
});

describe("TransactionsPage: lending transactions", () => {
  it("[FR-12.6] opens a lending transaction read-only, with a link to its record", async () => {
    const recordId = "6730f1a2b3c4d5e6f7a8b9f1";
    const loan = transaction("6730f1a2b3c4d5e6f7a8b9a5", "2026-11-24", {
      payee: "Rahul",
      source: { kind: "lending", recordId },
    });
    stubTransactionsApi((call) =>
      call.method === "GET" && call.url === "/api/v1/transactions"
        ? { items: [loan], nextCursor: null }
        : routes(call),
    );
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: /Rahul/ }));

    const dialog = await screen.findByRole("dialog", { name: "Lending" });
    expect(within(dialog).getByText(/To change it, open the record/)).toBeTruthy();
    const link = within(dialog).getByRole("link", { name: "Open lending record" });
    expect(link.getAttribute("href")).toBe(`/plan/lending/${recordId}`);
  });
});
