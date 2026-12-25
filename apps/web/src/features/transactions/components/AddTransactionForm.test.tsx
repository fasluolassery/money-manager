// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AddTransactionForm } from "./AddTransactionForm.js";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const ME = {
  name: "Save Fas",
  email: "save@example.com",
  timezone: "Asia/Kolkata",
  openingBalance: 0,
  openingBalanceDate: "2026-11-01",
  currency: "INR",
  lastBackupAt: null,
  onboardedAt: "2026-11-01T00:00:00.000Z",
  version: 1,
};
const category = (id: string, name: string, look: string, type: string, builtIn = false) => ({
  id,
  name,
  icon: look.split(" ")[1],
  colour: look.split(" ")[0],
  type,
  builtIn,
  version: 1,
});
const CATEGORIES = [
  category("6730f1a2b3c4d5e6f7a8b901", "Food", "orange burger", "expense"),
  category("6730f1a2b3c4d5e6f7a8b902", "Rent", "violet house", "expense"),
  category("6730f1a2b3c4d5e6f7a8b903", "Salary", "green briefcase", "income"),
  category("6730f1a2b3c4d5e6f7a8b904", "Lending", "plum exchange", "both", true),
];
const RECENT = [{ categoryId: "6730f1a2b3c4d5e6f7a8b902" }];
const SAVED = {
  id: "6730f1a2b3c4d5e6f7a8b9ff",
  type: "expense",
  amount: 35000,
  currency: "INR",
  categoryId: "6730f1a2b3c4d5e6f7a8b901",
  date: "2026-11-24",
  payee: null,
  note: null,
  source: { kind: "manual" },
  version: 1,
};

type Reply = { status: number; body: unknown } | "offline";
let posts: Record<string, unknown>[];
let postReplies: Reply[];

const ok = (data: unknown) => ({ status: 200, body: { success: true, data } });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  posts = [];
  postReplies = [{ status: 201, body: { success: true, data: SAVED } }];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      let reply: Reply = ok(null);
      if (init?.method === "POST") {
        posts.push(JSON.parse(String(init.body)));
        reply = postReplies.shift() ?? ok(SAVED);
      } else if (url.endsWith("/me")) reply = ok(ME);
      else if (url.endsWith("/categories")) reply = ok(CATEGORIES);
      else if (url.includes("/transactions")) reply = ok({ items: RECENT, nextCursor: null });
      if (reply === "offline") throw new TypeError("Failed to fetch");
      const { status, body } = reply;
      return { ok: status < 400, status, json: async () => body };
    }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  toast.success.mockReset();
  toast.error.mockReset();
});

function renderForm(onSaved = vi.fn()) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <AddTransactionForm onSaved={onSaved} />
    </QueryClientProvider>,
  );
  return onSaved;
}

const amountField = () => screen.getByLabelText("Amount");
const saveButton = () => screen.getByRole("button", { name: "Save" });

describe("AddTransactionForm", () => {
  it("[FR-4.7] focuses the amount field with the decimal keypad", () => {
    renderForm();
    expect(document.activeElement).toBe(amountField());
    expect(amountField().getAttribute("inputmode")).toBe("decimal");
  });

  it("[FR-4.8] shows only expense categories, recently used first, never Lending", async () => {
    renderForm();
    await screen.findByRole("button", { name: "Rent" });
    const tiles = screen
      .getAllByRole("button", { pressed: false })
      .map((b) => b.getAttribute("aria-label"));
    expect(tiles.filter(Boolean)).toEqual(["Rent", "Food"]);
    expect(screen.queryByRole("button", { name: "Lending" })).toBeNull();
  });

  it("[FR-4.8] shows income categories after switching to Income", async () => {
    renderForm();
    await userEvent.click(await screen.findByRole("radio", { name: "Income" }));
    expect(await screen.findByRole("button", { name: "Salary" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Food" })).toBeNull();
  });
});

describe("AddTransactionForm saving", () => {
  it("[FR-4.9] saves with the amount, one category tap and Save", async () => {
    const onSaved = renderForm();
    await userEvent.type(amountField(), "350");
    expect(saveButton().hasAttribute("disabled")).toBe(true);
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    await userEvent.click(saveButton());

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(posts).toEqual([
      {
        type: "expense",
        amount: 35000,
        categoryId: "6730f1a2b3c4d5e6f7a8b901",
        date: "2026-11-24",
        payee: null,
        note: null,
        idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/),
      },
    ]);
    expect(toast.success).toHaveBeenCalledWith(
      "Expense saved",
      expect.objectContaining({ action: expect.objectContaining({ label: "Undo" }) }),
    );
  });

  it("[FR-4.9] saves with Enter on the keypad once a category is selected", async () => {
    const onSaved = renderForm();
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    await userEvent.type(amountField(), "350{Enter}");

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(posts).toHaveLength(1);
  });
});

describe("AddTransactionForm failures", () => {
  it("[FR-4.14] keeps everything after a failed save and retries with the same retry key", async () => {
    postReplies = ["offline", { status: 201, body: { success: true, data: SAVED } }];
    const onSaved = renderForm();
    await userEvent.type(amountField(), "350");
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    await userEvent.click(saveButton());

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(onSaved).not.toHaveBeenCalled();
    expect((amountField() as HTMLInputElement).value).toBe("350");
    const retry = toast.error.mock.calls[0]?.[1]?.action;
    expect(retry.label).toBe("Retry");
    retry.onClick();

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(posts).toHaveLength(2);
    expect(posts[1]?.idempotencyKey).toBe(posts[0]?.idempotencyKey);
  });

  it("shows the server's field errors under the matching fields", async () => {
    postReplies = [
      {
        status: 400,
        body: {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Check the highlighted fields.",
            details: [{ field: "amount", message: "Amount must be more than ₹0" }],
          },
        },
      },
    ];
    renderForm();
    await userEvent.type(amountField(), "1");
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    await userEvent.click(saveButton());

    expect(await screen.findByText("Amount must be more than ₹0")).toBeTruthy();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
