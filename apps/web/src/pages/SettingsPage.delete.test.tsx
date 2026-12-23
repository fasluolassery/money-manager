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

let deletes: unknown[];
let deleteOk: boolean;

beforeEach(() => {
  deletes = [];
  deleteOk = true;
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "DELETE") {
        deletes.push(JSON.parse(String(init.body)));
        return deleteOk
          ? {
              ok: true,
              status: 200,
              json: async () => ({ success: true, data: { deleted: true } }),
            }
          : {
              ok: false,
              status: 500,
              json: async () => ({
                success: false,
                error: {
                  code: "INTERNAL_ERROR",
                  message: "Something went wrong. Try again in a moment.",
                },
              }),
            };
      }
      return { ok: true, status: 200, json: async () => ({ success: true, data: ME }) };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  toast.success.mockReset();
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

async function openDialog() {
  await userEvent.click(await screen.findByRole("button", { name: "Delete account" }));
  return screen.findByRole("alertdialog", { name: "Delete your account?" });
}

describe("SettingsPage: Delete account", () => {
  it("[FR-10.12] deletes only once the phrase is typed exactly, then goes to sign-in", async () => {
    renderSettings();
    const dialog = await openDialog();
    expect(dialog.textContent).toContain(
      "Type 'delete my account' to permanently delete your account and all your data.",
    );
    expect(dialog.textContent).toContain("download a backup first");
    const confirm = within(dialog).getByRole("button", { name: "Delete account" });
    const input = within(dialog).getByLabelText("Confirmation phrase");

    await userEvent.type(input, "delete my acount");
    expect(confirm.hasAttribute("disabled")).toBe(true);
    await userEvent.clear(input);
    await userEvent.type(input, "delete my account");
    expect(confirm.hasAttribute("disabled")).toBe(false);
    await userEvent.click(confirm);

    expect(await screen.findByText("Sign-in screen")).toBeTruthy();
    expect(deletes).toEqual([{ confirmation: "delete my account" }]);
    expect(toast.success).toHaveBeenCalledWith("Account deleted");
  });

  it("[FR-10.12] Cancel deletes nothing", async () => {
    renderSettings();
    const dialog = await openDialog();

    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(deletes).toEqual([]);
  });

  it("[FR-10.12] a failure keeps the dialog open and shows the server's message", async () => {
    deleteOk = false;
    renderSettings();
    const dialog = await openDialog();

    await userEvent.type(within(dialog).getByLabelText("Confirmation phrase"), "delete my account");
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete account" }));

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Something went wrong. Try again in a moment."),
    );
    expect(screen.getByRole("alertdialog")).toBeTruthy();
    expect(screen.queryByText("Sign-in screen")).toBeNull();
  });
});
