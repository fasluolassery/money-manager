// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { AddFlow } from "./AddFlow.js";
import {
  CATEGORIES,
  type FakeServer,
  ok,
  type Reply,
  SAVED,
  startServer,
} from "./add-flow-test-support.js";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn(), dismiss: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

let server: FakeServer;
beforeEach(() => {
  server = startServer();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  toast.success.mockReset();
  toast.error.mockReset();
});

/** The Add page on a phone, or its window on a laptop. */
function openAdd(size: "phone" | "laptop" = "phone") {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
  vi.stubGlobal("matchMedia", () => ({
    matches: size === "laptop",
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  const onSaved = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const { unmount } = render(
    <QueryClientProvider client={client}>
      <ResponsiveDrawer open onOpenChange={vi.fn()} title="Add transaction" ownBar>
        <AddFlow onSaved={onSaved} />
      </ResponsiveDrawer>
    </QueryClientProvider>,
  );
  return Object.assign(onSaved, { leave: unmount });
}

const amountField = () => screen.getByLabelText("How much?") as HTMLInputElement;
const button = (name: string) => screen.getByRole("button", { name });
const press = async (...keys: string[]) => {
  for (const key of keys) await userEvent.click(button(key));
};
const categoryNames = () =>
  within(screen.getByRole("group", { name: /^(What was it for|Where did it come from)\?$/ }))
    .getAllByRole("button")
    .map((tile) => tile.textContent);

async function addFood() {
  await press("3", "5", "0", "Next");
  await userEvent.click(await screen.findByRole("button", { name: "Food" }));
}

describe("adding on a phone", () => {
  it("[FR-4.7] the amount has the focus and its own keypad, not the phone's keyboard", async () => {
    openAdd();
    expect(document.activeElement).toBe(amountField());
    expect(amountField().getAttribute("inputmode")).toBe("none");
    await press("1", "2", "3", "4", "Decimal point", "5");
    expect(amountField().value).toBe("1,234.5");
    await press("Delete digit", "Delete digit");
    expect(amountField().value).toBe("1,234");
  });

  it("[FR-4.7] a screen reader hears the amount as the keypad changes it", async () => {
    openAdd();
    await press("2", "5");
    expect(screen.getByText("₹25").getAttribute("aria-live")).toBe("polite");
  });

  it("[FR-4.7] a keyboard types, Backspace deletes and Enter goes on", async () => {
    openAdd();
    await userEvent.keyboard("2509{Backspace}{Enter}");
    expect(await screen.findByRole("button", { name: "Change amount, ₹250" })).toBeTruthy();
  });

  it("[FR-4.9] Next is off while the amount is empty or 0", async () => {
    openAdd();
    expect(button("Next").hasAttribute("disabled")).toBe(true);
    await press("0");
    expect(button("Next").hasAttribute("disabled")).toBe(true);
    await userEvent.keyboard("{Enter}");
    expect(amountField()).toBeTruthy();
    await press("5");
    expect(button("Next").hasAttribute("disabled")).toBe(false);
  });

  it("[FR-4.9] amount, Next and a category save it", async () => {
    const onSaved = openAdd();
    await press("3", "5", "0", "Next");
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(server.posts).toEqual([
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
  });

  it("[FR-4.9] Back from the categories keeps the amount", async () => {
    openAdd();
    await press("2", "5", "Next", "Back");
    expect(amountField().value).toBe("25");
    expect(document.activeElement).toBe(amountField());
  });
});

describe("choosing a category on a phone", () => {
  it("[FR-4.8] shows only expense categories, recently used first, never Lending", async () => {
    openAdd();
    await press("5", "Next");
    await screen.findByRole("button", { name: "Rent" });
    await waitFor(() => expect(categoryNames()).toEqual(["Rent", "Food"]));
  });

  it("[FR-4.4] [FR-4.8] switching to Income shows income categories", async () => {
    openAdd();
    await press("5", "Next");
    await userEvent.click(screen.getByRole("radio", { name: "Income" }));
    await waitFor(() => expect(categoryNames()).toEqual(["Salary"]));
  });

  it("[FR-4.13] Paid to or note opens both, with suggestions", async () => {
    server.postReplies = [
      { status: 201, body: { success: true, data: { ...SAVED, payee: "Swiggy" } } },
    ];
    openAdd();
    await press("5", "Next", "Paid to or note");
    await userEvent.type(screen.getByLabelText("Paid to"), "Swi");
    await userEvent.click(await screen.findByRole("option", { name: "Swiggy" }));
    await userEvent.type(screen.getByLabelText("Note"), "Lunch");
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    await waitFor(() => expect(server.posts[0]).toMatchObject({ payee: "Swiggy", note: "Lunch" }));
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Swiggy, ₹350 saved", expect.anything()),
    );
  });
});

describe("after choosing a category", () => {
  it("[FR-5.1] [FR-9.25] the message names it, and Undo moves it to the Trash", async () => {
    openAdd();
    await addFood();
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Food, ₹350 saved", {
        duration: 6000,
        action: expect.objectContaining({ label: "Undo" }),
      }),
    );
    act(() => toast.success.mock.calls[0]?.[1].action.onClick());
    await waitFor(() => expect(server.trashed).toHaveLength(1));
    expect(server.trashed[0]).toContain(SAVED.id);
  });

  it("[FR-4.14] tapping a category twice saves once", async () => {
    const onSaved = openAdd();
    await press("5", "Next");
    const food = await screen.findByRole("button", { name: "Food" });
    act(() => {
      food.click();
      food.click();
      button("Rent").click();
    });
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(server.posts).toHaveLength(1);
  });
});

describe("when saving fails", () => {
  it("[FR-4.14] a failed save keeps everything, and Retry doesn't make a second one", async () => {
    server.postReplies = ["offline", { status: 201, body: { success: true, data: SAVED } }];
    const onSaved = openAdd();
    await addFood();

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(onSaved).not.toHaveBeenCalled();
    expect(button("Change amount, ₹350")).toBeTruthy();
    const retry = toast.error.mock.calls[0]?.[1]?.action;
    expect(retry.label).toBe("Retry");
    act(() => retry.onClick());

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(server.posts).toHaveLength(2);
    expect(server.posts[1]?.idempotencyKey).toBe(server.posts[0]?.idempotencyKey);
  });

  it("[FR-4.14] tapping a category again after a failure saves it and clears the message", async () => {
    server.postReplies = ["offline", { status: 201, body: { success: true, data: SAVED } }];
    const onSaved = openAdd();
    await addFood();
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    toast.dismiss.mockReset();
    await userEvent.click(button("Food"));

    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(toast.dismiss).toHaveBeenCalledWith(toast.error.mock.calls[0]?.[1]?.id);
  });

  it("[FR-4.14] Retry still saves, and says so, after the page was closed", async () => {
    server.postReplies = ["offline", { status: 201, body: { success: true, data: SAVED } }];
    const onSaved = openAdd();
    await addFood();
    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    onSaved.leave();
    toast.error.mock.calls[0]?.[1]?.action.onClick();
    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Food, ₹350 saved", expect.anything()),
    );
    expect(onSaved).not.toHaveBeenCalled();
  });
});

const refused = (field: string, message: string): Reply => ({
  status: 400,
  body: {
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Check the highlighted fields.",
      details: [{ field, message }],
    },
  },
});

describe("a save the server refuses", () => {
  it("[FR-4.10] an amount the server refuses brings back the first step", async () => {
    server.postReplies = [refused("amount", "Amount must be more than ₹0")];
    openAdd();
    await addFood();
    expect(await screen.findByText("Amount must be more than ₹0")).toBeTruthy();
    expect(amountField().value).toBe("350");
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("[FR-4.14] a category the server refuses says so, and another one can be chosen", async () => {
    server.postReplies = [refused("categoryId", "Choose another category"), ok(SAVED)];
    const onSaved = openAdd();
    await addFood();
    expect(await screen.findByText("Choose another category")).toBeTruthy();
    await userEvent.click(button("Rent"));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  });
});

describe("adding on a laptop", () => {
  it("[FR-4.9] the amount and the categories are in one window, without the keypad", async () => {
    const onSaved = openAdd("laptop");
    expect(document.activeElement).toBe(amountField());
    expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Keypad" })).toBeNull();
    await userEvent.keyboard("350");
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
    expect(server.posts[0]).toMatchObject({ amount: 35000, categoryId: CATEGORIES[0]?.id });
  });

  it("[FR-4.7] Enter goes on to the first category", async () => {
    openAdd("laptop");
    const rent = await screen.findByRole("button", { name: "Rent" });
    await waitFor(() => expect(categoryNames()).toEqual(["Rent", "Food"]));
    await userEvent.keyboard("350{Enter}");
    expect(document.activeElement).toBe(rent);
  });

  it("[FR-4.10] a category without an amount asks for the amount first", async () => {
    openAdd("laptop");
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    expect(await screen.findByText("Enter an amount first")).toBeTruthy();
    expect(document.activeElement).toBe(amountField());
    expect(server.posts).toHaveLength(0);
  });
});
