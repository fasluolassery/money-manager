// @vitest-environment jsdom
import { CONFLICT_MESSAGES, RULE_MESSAGES } from "@money-manager/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettingsCategoriesPage from "./SettingsCategoriesPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const category = (id: string, name: string, look: string, type: string, builtIn = false) => ({
  id: id.padEnd(24, "0"),
  name,
  icon: look.split(" ")[1],
  colour: look.split(" ")[0],
  type,
  builtIn,
  version: 1,
});
const CATEGORIES = [
  category("a1", "Food", "orange burger", "expense"),
  category("a2", "Rent", "violet house", "expense"),
  category("b1", "Salary", "green briefcase", "income"),
  category("c1", "Lending", "plum exchange", "both", true),
];

type Reply = { status: number; body: unknown };
let writes: { method: string; url: string; body: Record<string, unknown> }[];
let writeReplies: Reply[];

const ok = (data: unknown): Reply => ({ status: 200, body: { success: true, data } });
const failure = (status: number, code: string, message: string): Reply => ({
  status,
  body: { success: false, error: { code, message, requestId: "req-1" } },
});

beforeEach(() => {
  writes = [];
  writeReplies = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      let reply = ok(CATEGORIES);
      if (init?.method !== undefined && init.method !== "GET") {
        writes.push({ method: init.method, url, body: JSON.parse(String(init.body)) });
        reply = writeReplies.shift() ?? ok({ id: CATEGORIES[0]?.id });
      }
      return { ok: reply.status < 400, status: reply.status, json: async () => reply.body };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  toast.success.mockReset();
  toast.error.mockReset();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <SettingsCategoriesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SettingsCategoriesPage", () => {
  it("[FR-5.5] lists categories by type with their icon, Lending built in and locked", async () => {
    renderPage();
    expect(await screen.findByRole("button", { name: "Edit Food" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Edit Salary" })).toBeTruthy();
    expect(screen.getByText("Lending")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit Lending" })).toBeNull();
    expect(screen.getByLabelText("Built in, can't be changed")).toBeTruthy();
  });

  it("[FR-5.5] shows the server's 409 message under the name for a duplicate", async () => {
    writeReplies = [failure(409, "CONFLICT", CONFLICT_MESSAGES.categoryName)];
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Add category" }));
    await userEvent.type(await screen.findByLabelText("Name"), "food");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText(CONFLICT_MESSAGES.categoryName)).toBeTruthy();
    expect(writes[0]).toMatchObject({ method: "POST", body: { name: "food", type: "expense" } });
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe("SettingsCategoriesPage icons", () => {
  it("[FR-5.3] [FR-5.5] saves the icon and colour chosen for a new category", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Add category" }));
    await userEvent.type(await screen.findByLabelText("Name"), "Pets");
    await userEvent.click(screen.getByRole("button", { name: "Change icon: slate tag" }));
    await userEvent.click(await screen.findByRole("button", { name: "Paw" }));
    await userEvent.click(screen.getByRole("button", { name: "Pink" }));
    expect(screen.getByRole("button", { name: "Paw" }).getAttribute("aria-pressed")).toBe("true");
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await vi.waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      method: "POST",
      body: { name: "Pets", icon: "paw", colour: "pink", type: "expense" },
    });
  });

  it("[FR-5.3] changes only the colour of a category I already have", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Food" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Change icon: orange burger" }),
    );
    await userEvent.click(await screen.findByRole("button", { name: "Teal" }));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await vi.waitFor(() => expect(writes).toHaveLength(1));
    expect(writes[0]).toMatchObject({
      method: "PATCH",
      body: { version: 1, name: "Food", icon: "burger", colour: "teal" },
    });
  });
});

describe("SettingsCategoriesPage delete", () => {
  it("[FR-5.8] deleting a used category needs a target of the same type", async () => {
    writeReplies = [failure(422, "RULE_VIOLATION", RULE_MESSAGES.moveTargetRequired)];
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Edit Food" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete category" }));
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }));

    const move = await screen.findByRole("button", { name: "Move and delete" });
    expect(move.hasAttribute("disabled")).toBe(true);
    const targets = screen.getAllByRole("radio").map((r) => r.parentElement?.textContent);
    expect(targets).toEqual(["Rent"]);

    await userEvent.click(screen.getByRole("radio", { name: "Rent" }));
    await userEvent.click(move);

    await vi.waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[0]?.body).toEqual({ version: 1 });
    expect(writes[1]).toMatchObject({
      method: "DELETE",
      body: { version: 1, moveToCategoryId: CATEGORIES[1]?.id },
    });
    await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith("Food deleted"));
  });
});
