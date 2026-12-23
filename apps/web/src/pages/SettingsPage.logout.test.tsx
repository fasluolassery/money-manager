// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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

let authCalls: string[];
let authOk: boolean;

beforeEach(() => {
  authCalls = [];
  authOk = true;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/api/auth/")) {
        authCalls.push(`${init?.method} ${url}`);
        return { ok: authOk, status: authOk ? 200 : 500, json: async () => ({}) };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: ME }) };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  toast.error.mockReset();
});

function renderSettings() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: "/settings", element: <SettingsPage /> },
      { path: "/sign-in", element: <p>Sign-in screen</p> },
    ],
    { initialEntries: ["/settings"] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("SettingsPage: log out", () => {
  it("[FR-12.7] Log out ends this device's session and goes to sign-in", async () => {
    renderSettings();

    await userEvent.click(await screen.findByRole("button", { name: "Log out" }));

    expect(await screen.findByText("Sign-in screen")).toBeTruthy();
    expect(authCalls).toEqual(["POST /api/auth/sign-out"]);
  });

  it("[FR-10.9] Log out of all devices asks first, then ends every session and goes to sign-in", async () => {
    renderSettings();

    await userEvent.click(await screen.findByRole("button", { name: "Log out of all devices" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Log out of all devices?" });
    expect(dialog.textContent).toContain("including this device");
    expect(authCalls).toEqual([]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Log out of all devices" }));

    expect(await screen.findByText("Sign-in screen")).toBeTruthy();
    expect(authCalls).toEqual(["POST /api/auth/revoke-sessions"]);
  });

  it("[FR-10.9] Cancel keeps every session", async () => {
    renderSettings();

    await userEvent.click(await screen.findByRole("button", { name: "Log out of all devices" }));
    await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(authCalls).toEqual([]);
  });

  it("[FR-10.9] a failure stays on Settings and shows the catalogue message", async () => {
    authOk = false;
    renderSettings();

    await userEvent.click(await screen.findByRole("button", { name: "Log out of all devices" }));
    await userEvent.click(
      within(await screen.findByRole("alertdialog")).getByRole("button", {
        name: "Log out of all devices",
      }),
    );

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Something went wrong. Try again in a moment."),
    );
    expect(screen.queryByText("Sign-in screen")).toBeNull();
  });
});
