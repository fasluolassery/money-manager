// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomePage from "./HomePage.js";
import { buildHomePeriods } from "./home-test-support.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => false }));

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

let backupReminder: boolean;

const TRANSACTION = {
  id: "t1",
  type: "expense",
  amount: 35_000,
  currency: "INR",
  categoryId: "6730f1a2b3c4d5e6f7a8b901",
  date: "2026-11-24",
  payee: null,
  note: null,
  source: { kind: "manual" },
  version: 1,
};
const home = () => ({
  balance: 0,
  month: "2026-11",
  spent: 0,
  income: 0,
  topCategories: [],
  recent: [TRANSACTION],
  billsDue: [],
  overdueLending: [],
  backupReminder,
  periods: buildHomePeriods([TRANSACTION]),
  hasTransactions: true,
});

beforeEach(() => {
  backupReminder = true;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.endsWith("/me/backup")) {
        backupReminder = false;
        return {
          ok: true,
          status: 200,
          headers: new Headers({
            "Content-Disposition": "attachment; filename=outgo-backup-2026-11-24.json",
          }),
          blob: async () => new Blob(["{}"]),
        };
      }
      let data: unknown = null;
      if (url.endsWith("/home")) data = home();
      else if (url.endsWith("/categories")) data = [];
      else if (url.endsWith("/me")) data = { name: "Save Kumar", timezone: "Asia/Kolkata" };
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
  URL.createObjectURL = vi.fn(() => "blob:backup");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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

describe("HomePage backup reminder", () => {
  it("[FR-10.5] [FR-12.3] shows the reminder, and downloading hides it", async () => {
    renderHome();

    const card = await screen.findByRole("region", { name: "Time for a backup" });
    expect(within(card).getByText("It's been a while since your last backup.")).toBeTruthy();
    await userEvent.click(within(card).getByRole("button", { name: "Download" }));

    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Time for a backup" })).toBeNull(),
    );
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith("Backup downloaded");
  });

  it("[FR-10.5] shows no reminder within 30 days of the last backup", async () => {
    backupReminder = false;
    renderHome();

    expect(await screen.findByRole("region", { name: "Latest" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Time for a backup" })).toBeNull();
  });
});
