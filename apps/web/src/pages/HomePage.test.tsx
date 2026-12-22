// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddTransactionContext } from "@/lib/add-transaction.js";
import HomePage from "./HomePage.js";

function stub(items: unknown[]) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const data = url.includes("/transactions") ? { items, nextCursor: null } : { balance: 0 };
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
}

function renderHome(openAdd = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/", element: <HomePage /> }]);
  render(
    <QueryClientProvider client={client}>
      <AddTransactionContext.Provider value={openAdd}>
        <RouterProvider router={router} />
      </AddTransactionContext.Provider>
    </QueryClientProvider>,
  );
  return openAdd;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HomePage", () => {
  it("[FR-12.2] shows the first-run empty state, whose button opens the Add sheet", async () => {
    stub([]);
    const openAdd = renderHome();

    expect(await screen.findByText("Let's track your first expense")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Add your first expense" }));

    expect(openAdd).toHaveBeenCalledTimes(1);
  });

  it("shows the balance card once there are transactions", async () => {
    stub([{ id: "t1" }]);
    renderHome();

    expect(await screen.findByText("Balance")).toBeTruthy();
    expect(screen.queryByText("Let's track your first expense")).toBeNull();
  });
});
