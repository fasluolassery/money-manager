// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { queryKeys } from "@/lib/query-keys.js";
import SettingsPage from "./SettingsPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const ME = {
  name: "Set Fas",
  email: "set@example.com",
  timezone: "Asia/Kolkata",
  openingBalance: 0,
  openingBalanceDate: "2026-11-01",
  currency: "INR",
  lastBackupAt: null,
  onboardedAt: "2026-11-01T00:00:00.000Z",
  version: 1,
};
const FILE = new Blob(['{"formatVersion":1}'], { type: "application/json" });

let backupResponse: () => object;

beforeEach(() => {
  backupResponse = () => ({
    ok: true,
    status: 200,
    headers: new Headers({
      // Express leaves the quotes off a plain name.
      "Content-Disposition": "attachment; filename=outgo-backup-2026-11-25.json",
    }),
    blob: async () => FILE,
  });
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) =>
      url.endsWith("/me/backup")
        ? backupResponse()
        : { ok: true, status: 200, json: async () => ({ success: true, data: ME }) },
    ),
  );
  URL.createObjectURL = vi.fn(() => "blob:backup");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  toast.success.mockReset();
  toast.error.mockReset();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

describe("SettingsPage: Download backup", () => {
  it("[FR-10.3] saves the file under the server's name and refreshes the profile", async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const client = renderPage();
    const invalidate = vi.spyOn(client, "invalidateQueries");

    await userEvent.click(await screen.findByRole("button", { name: "Download backup" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Backup downloaded"));
    expect(URL.createObjectURL).toHaveBeenCalledWith(FILE);
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe("outgo-backup-2026-11-25.json");
    expect(link.href).toBe("blob:backup");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.me() });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: queryKeys.home() });
  });

  it("[FR-10.10] shows the server's message when the hourly limit is reached", async () => {
    backupResponse = () => ({
      ok: false,
      status: 429,
      headers: new Headers(),
      json: async () => ({
        success: false,
        error: { code: "RATE_LIMITED", message: "Too many requests. Wait a moment and try again." },
      }),
    });
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Download backup" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Too many requests. Wait a moment and try again."),
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });
});
