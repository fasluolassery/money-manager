// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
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
  openingBalance: 1_000_000,
  openingBalanceDate: "2026-11-01",
  currency: "INR",
  lastBackupAt: null,
  onboardedAt: "2026-11-01T00:00:00.000Z",
  version: 3,
};

let patches: Record<string, unknown>[];

beforeEach(() => {
  patches = [];
  localStorage.clear();
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      let data: unknown = ME;
      if (init?.method === "PATCH") {
        const body = JSON.parse(String(init.body));
        patches.push(body);
        data = { ...ME, ...body, version: ME.version + 1 };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data }) };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  toast.success.mockReset();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  client.setQueryData(queryKeys.home(), { balance: 1_000_000 });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SettingsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return client;
}

describe("SettingsPage", () => {
  it("[FR-12.7] shows the opening balance, categories, theme, timezone and the version", async () => {
    renderPage();
    expect(await screen.findByRole("button", { name: /Opening balance\s*₹10,000/ })).toBeTruthy();
    expect(screen.getByRole("link", { name: /Categories/ }).getAttribute("href")).toBe(
      "/settings/categories",
    );
    expect(screen.getByRole("button", { name: /Theme\s*Light/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Timezone\s*Asia\/Kolkata/ })).toBeTruthy();
    expect(screen.getByText("Version 0.0.0-test")).toBeTruthy();
  });

  it("[FR-9.14] saving a new opening balance refreshes Home's balance straight away", async () => {
    const client = renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /Opening balance/ }));
    const amount = await screen.findByRole("textbox", { name: "Opening balance" });
    await userEvent.clear(amount);
    await userEvent.type(amount, "25000");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Settings saved"));
    expect(patches).toEqual([
      {
        version: 3,
        timezone: "Asia/Kolkata",
        openingBalance: 2_500_000,
        openingBalanceDate: "2026-11-01",
      },
    ]);
    expect(client.getQueryState(queryKeys.home())?.isInvalidated).toBe(true);
  });

  it("[FR-12.7] a chosen theme applies now and is remembered on this device", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /Theme/ }));
    await userEvent.click(await screen.findByRole("radio", { name: "Dark" }));

    expect(localStorage.getItem("theme")).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(await screen.findByRole("button", { name: /Theme\s*Dark/ })).toBeTruthy();
  });
});
