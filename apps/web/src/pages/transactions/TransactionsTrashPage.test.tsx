// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TransactionsTrashPage from "./TransactionsTrashPage.js";
import { type Call, stubTransactionsApi, transaction } from "./transactions-test-server.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const TRASHED = {
  ...transaction("6730f1a2b3c4d5e6f7a8b9b1", "2026-11-20", { payee: "Swiggy", version: 2 }),
  deletedAt: "2026-11-24T08:00:00.000Z",
};

let calls: Call[];
let trash: object[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  trash = [TRASHED];
  calls = stubTransactionsApi((call) => {
    if (call.url === "/api/v1/transactions/trash") return { items: trash, nextCursor: null };
    if (call.method === "POST" || call.method === "DELETE") {
      trash = [];
      return call.method === "POST" ? { ...TRASHED, version: 3 } : { id: TRASHED.id };
    }
    return undefined;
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
        <TransactionsTrashPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("TransactionsTrashPage", () => {
  it("[FR-9.26] lists what's in the Trash with when it goes, and restores it", async () => {
    renderPage();
    const list = await screen.findByRole("list", { name: "Trash" });
    expect(within(list).getByText("Swiggy")).toBeTruthy();
    expect(within(list).getByText(/Deleted today · 30 days left/)).toBeTruthy();

    await userEvent.click(within(list).getByRole("button", { name: "Restore" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Restored"));
    expect(calls.find((c) => c.method === "POST")?.body).toEqual({ version: 2 });
    expect(await screen.findByText("Trash is empty")).toBeTruthy();
  });

  it("[FR-9.26] deletes for good only after the confirmation", async () => {
    renderPage();
    const list = await screen.findByRole("list", { name: "Trash" });

    await userEvent.click(within(list).getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete permanently?" });
    expect(calls.some((c) => c.method === "DELETE")).toBe(false);
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete permanently" }));

    await waitFor(() => expect(calls.some((c) => c.method === "DELETE")).toBe(true));
    const remove = calls.find((c) => c.method === "DELETE");
    expect(remove?.url).toBe(`/api/v1/transactions/${TRASHED.id}/permanent`);
    expect(remove?.body).toEqual({ version: 2 });
    expect(await screen.findByText("Trash is empty")).toBeTruthy();
  });
});
