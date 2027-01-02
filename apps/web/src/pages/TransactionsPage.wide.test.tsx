// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Loaded up front: the page loads it on demand, and compiling it mid-test can outlast a wait.
import "@/features/transactions/components/EditTransactionForm.js";
import TransactionsPage from "./TransactionsPage.js";
import {
  BILLS,
  stubTransactionsApi,
  transaction,
} from "./transactions/transactions-test-server.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));

const ITEMS = [
  transaction("6730f1a2b3c4d5e6f7a8b9a1", "2026-11-24", { payee: "Swiggy", note: "Dinner" }),
  transaction("6730f1a2b3c4d5e6f7a8b9a2", "2026-11-24", { amount: 10_000, payee: null }),
  transaction("6730f1a2b3c4d5e6f7a8b9a3", "2026-11-23", {
    amount: 180_000,
    categoryId: BILLS,
    payee: "Electricity",
    source: { kind: "bill" },
  }),
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  stubTransactionsApi((call) =>
    call.method === "GET" && call.url === "/api/v1/transactions"
      ? { items: ITEMS, nextCursor: null }
      : undefined,
  );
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
});

describe("TransactionsPage: the wide layout's table", () => {
  it("[FR-3.3] [FR-12.4] shows date, category, payee, note and amount, with each day's spending once", async () => {
    const table = await screen.findByRole("table", { name: "Transactions" });

    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((th) => th.textContent),
    ).toEqual(["Date", "Category", "Paid to", "Note", "Amount"]);
    const today = within(table).getByRole("rowheader", { name: /^Today\s*₹450 spent$/ });
    expect(today.getAttribute("rowspan")).toBe("2");
    const swiggy = within(table).getByText("Swiggy").closest("tr") as HTMLElement;
    expect(await within(swiggy).findByText("Food")).toBeTruthy();
    expect(within(swiggy).getByText("Dinner")).toBeTruthy();
    expect(within(swiggy).getByText("₹350")).toBeTruthy();
    expect(within(swiggy).getByRole("button", { name: "Food, Swiggy, Dinner, ₹350" })).toBeTruthy();
  });

  it("[FR-12.4] badges a bill payment", async () => {
    const payee = await screen.findByText("Electricity");
    const row = payee.closest("tr") as HTMLElement;
    expect(within(row).getByText("Bill")).toBeTruthy();
  });

  it("[FR-5.1] opens a transaction with the keyboard, also one without a payee", async () => {
    const row = await screen.findByRole("button", { name: "Food, ₹100" });

    row.focus();
    await userEvent.keyboard("{Enter}");

    const dialog = await screen.findByRole("dialog", { name: "Edit transaction" });
    const amount = await within(dialog).findByLabelText("Amount");
    expect((amount as HTMLInputElement).value).toBe("100");
  });
});
