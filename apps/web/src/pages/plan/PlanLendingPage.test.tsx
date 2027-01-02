// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type Call, stubApi } from "./goal-test-server.js";
import { lendingResponse } from "./lending-test-server.js";
import PlanLendingPage from "./PlanLendingPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const RAHUL = lendingResponse();
const VIKRAM = lendingResponse({
  id: "6730f1a2b3c4d5e6f7a8b9f2",
  person: "Vikram",
  direction: "borrowed",
  amount: 200_000,
  dueDate: null,
  totalRepaid: 0,
  remaining: 200_000,
  status: "open",
  repayments: [],
});

let calls: Call[];
let records: object[];

// jsdom has neither; the person suggestions (cmdk) use both.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal("ResizeObserver", NoopResizeObserver);
  Element.prototype.scrollIntoView ??= () => undefined;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  records = [RAHUL, VIKRAM];
  calls = stubApi({
    "/lending": (call) => {
      if (call.url.includes("status=settled")) return [];
      const direction = /direction=(\w+)/.exec(call.url)?.[1];
      return direction === undefined
        ? records
        : records.filter((record) => (record as { direction: string }).direction === direction);
    },
    "/lending/people": () => ({ people: ["Rahul"] }),
    "POST /lending": (call) => lendingResponse({ ...(call.body as object), repayments: [] }),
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
        <PlanLendingPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const listCalls = () => calls.filter((c) => c.method === "GET" && c.url.includes("/lending?"));

describe("PlanLendingPage", () => {
  it("[FR-12.6] [FR-8.5] lists open records with who owes whom, what's left and repaid progress", async () => {
    renderPage();

    const list = await screen.findByRole("list", { name: "Lending records" });
    const [rahul, vikram] = within(list).getAllByRole("link");
    expect(rahul?.textContent).toContain("Rahul owes you");
    expect(rahul?.textContent).toContain("4 days overdue");
    expect(rahul?.textContent).toContain("₹2,000");
    expect(rahul?.textContent).toContain("₹3,000 of ₹5,000");
    expect(rahul?.getAttribute("href")).toBe(`/plan/lending/${RAHUL.id}`);
    expect(vikram?.textContent).toContain("You owe Vikram");
    expect(listCalls()[0]?.url).toBe("/api/v1/lending?status=open");
  });

  it("[FR-12.6] shows the invitation when there are no records at all", async () => {
    records = [];
    renderPage();

    expect(
      await screen.findByText("No lending yet. Lent or borrowed money? Keep track here."),
    ).toBeTruthy();
  });

  it("[FR-8.2] [FR-12.6] adds a record, suggesting people used before", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /^New$/ }));
    const dialog = await screen.findByRole("dialog", { name: "New lending record" });

    await userEvent.click(within(dialog).getByRole("radio", { name: "I borrowed" }));
    await userEvent.type(within(dialog).getByLabelText("Person"), "Ra");
    await userEvent.click(await screen.findByRole("option", { name: "Rahul" }));
    await userEvent.type(within(dialog).getByLabelText("Amount"), "5000");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Lending record saved"));
    const create = calls.find((c) => c.method === "POST");
    expect(create?.body).toMatchObject({
      direction: "borrowed",
      person: "Rahul",
      amount: 500_000,
      date: "2026-11-24",
      dueDate: null,
      idempotencyKey: expect.any(String),
    });
  });
});

describe("PlanLendingPage: the filters and the total", () => {
  it("[FR-8.16] filters by direction and by open or settled", async () => {
    renderPage();
    await screen.findByRole("list", { name: "Lending records" });

    await userEvent.click(screen.getByRole("radio", { name: "Borrowed" }));
    await waitFor(() =>
      expect(listCalls().at(-1)?.url).toBe("/api/v1/lending?direction=borrowed&status=open"),
    );
    await userEvent.click(screen.getByRole("radio", { name: "Settled" }));

    expect(await screen.findByText("No records match these filters.")).toBeTruthy();
    expect(listCalls().at(-1)?.url).toBe("/api/v1/lending?direction=borrowed&status=settled");
  });

  it("[FR-12.6] [FR-8.16] starts with what is coming back, or what I owe for Borrowed", async () => {
    renderPage();
    const coming = (await screen.findByText("Coming back to you")).parentElement;
    expect(coming?.textContent).toContain("₹2,000");

    await userEvent.click(screen.getByRole("radio", { name: "Settled" }));
    expect(await screen.findByText("No records match these filters.")).toBeTruthy();
    expect(screen.getByText("Coming back to you").parentElement?.textContent).toContain("₹2,000");

    await userEvent.click(screen.getByRole("radio", { name: "Borrowed" }));
    const owed = (await screen.findByText("You still owe")).parentElement;
    expect(owed?.textContent).toContain("₹2,000");
  });
});

describe("the due date of a new lending record", () => {
  it("[FR-9.4] [FR-9.8] starts the due date at the record's date, and marks today", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /^New$/ }));
    const dialog = await screen.findByRole("dialog", { name: "New lending record" });

    await userEvent.click(within(dialog).getByRole("button", { name: "Yesterday" }));
    await userEvent.click(within(dialog).getByRole("button", { name: "Optional" }));

    const day = (name: RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
    expect(day(/^Today, /).textContent).toBe("24");
    expect(day(/November 23rd/).disabled).toBe(false);
    expect(day(/November 22nd/).disabled).toBe(true);
  });
});
