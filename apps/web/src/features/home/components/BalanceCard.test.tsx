// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { BalanceCard } from "./BalanceCard.js";

type Reply = { status: number; body: unknown };

function stubHome(replies: Reply[]) {
  const fetchMock = vi.fn(async () => {
    const reply = replies.shift() ?? { status: 500, body: {} };
    return { ok: reply.status < 400, status: reply.status, json: async () => reply.body };
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: "/", element: <BalanceCard /> },
      { path: "/reports", element: <p>Reports page</p> },
    ],
    { initialEntries: ["/"] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("BalanceCard", () => {
  it("[FR-9.13] shows the overall balance in rupees", async () => {
    stubHome([{ status: 200, body: { success: true, data: { balance: 4_230_000 } } }]);
    renderCard();

    expect(await screen.findByText("₹42,300")).toBeTruthy();
    expect(screen.getByText("Balance")).toBeTruthy();
  });

  it("[FR-9.16] shows a negative balance with a minus sign, never in the alert colour", async () => {
    stubHome([{ status: 200, body: { success: true, data: { balance: -200_000 } } }]);
    renderCard();

    const amount = await screen.findByText("−₹2,000");
    expect(amount.classList.contains("text-text")).toBe(true);
    expect(amount.classList.contains("text-alert")).toBe(false);
  });

  it("opens Reports when tapped (UI.md flow 2.7)", async () => {
    stubHome([{ status: 200, body: { success: true, data: { balance: 0 } } }]);
    renderCard();

    await userEvent.click(await screen.findByRole("link"));

    expect(await screen.findByText("Reports page")).toBeTruthy();
  });

  it("shows an error with Retry and the request id, and recovers on Retry (UI.md 5.1)", async () => {
    const error = {
      success: false,
      error: { code: "INTERNAL_ERROR", message: "Something went wrong.", requestId: "req-1" },
    };
    const fetchMock = stubHome([
      { status: 500, body: error },
      { status: 200, body: { success: true, data: { balance: 100 } } },
    ]);
    renderCard();

    expect(await screen.findByText("Request ID: req-1")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByText("₹1")).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
