// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiFailure, type Call, stubApi } from "./goal-test-server.js";
import { lendingResponse } from "./lending-test-server.js";
import PlanLendingDetailPage from "./PlanLendingDetailPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const celebrate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/celebrate.js", () => ({ celebrate }));

const RECORD = lendingResponse();
const LATEST = RECORD.repayments[1];
const settled = lendingResponse({
  totalRepaid: 500_000,
  remaining: 0,
  status: "settled",
  version: 4,
});

let calls: Call[];
let repayReply: () => unknown;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  repayReply = () => settled;
  calls = stubApi({
    [`/lending/${RECORD.id}`]: () => RECORD,
    "POST /repayments": () => repayReply(),
    [`PATCH /repayments/${LATEST?.id}`]: () => lendingResponse({ version: 4 }),
    [`DELETE /repayments/${LATEST?.id}`]: () => lendingResponse({ version: 4 }),
    [`DELETE /lending/${RECORD.id}`]: () => ({ id: RECORD.id }),
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  toast.success.mockReset();
  celebrate.mockReset();
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: "/plan/lending/:id", element: <PlanLendingDetailPage /> },
      { path: "/plan/lending", element: <p>Lending list</p> },
    ],
    { initialEntries: [`/plan/lending/${RECORD.id}`] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const sent = (method: string, path: string) =>
  calls.find((c) => c.method === method && c.url.endsWith(path));

async function openRepayment() {
  await userEvent.click(await screen.findByRole("button", { name: "Add repayment" }));
  return screen.findByRole("dialog", { name: "Add repayment" });
}

describe("PlanLendingDetailPage: the record", () => {
  it("[FR-8.5] shows the original, repaid and remaining amounts, and the repayments newest first", async () => {
    renderPage();

    expect(await screen.findByRole("heading", { name: "Rahul owes you" })).toBeTruthy();
    expect(screen.getByText("4 days overdue")).toBeTruthy();
    expect(screen.getByText("Lent on 1 Nov 2026 · due 20 Nov 2026")).toBeTruthy();
    const figures = screen.getAllByRole("definition").map((d) => d.textContent);
    expect(figures).toEqual(["₹5,000", "₹3,000", "₹2,000"]);
    const repayments = screen.getByRole("region", { name: "Repayments" });
    const rows = within(repayments).getAllByRole("button");
    expect(rows.map((row) => row.getAttribute("aria-label"))).toEqual([
      "Edit repayment of ₹2,000 on 15 Nov 2026",
      "Edit repayment of ₹1,000 on 5 Nov 2026",
    ]);
  });

  it("[FR-8.14] deletes the record after saying its transactions go too", async () => {
    renderPage();

    await userEvent.click(await screen.findByRole("button", { name: "Delete record" }));
    const dialog = await screen.findByRole("alertdialog", {
      name: "Delete the record with Rahul?",
    });
    expect(dialog.textContent).toContain(
      "Its repayments and all their transactions are deleted too",
    );
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete record" }));

    expect(await screen.findByText("Lending list")).toBeTruthy();
    expect(sent("DELETE", `/lending/${RECORD.id}`)?.body).toEqual({ version: 3 });
  });
});

describe("PlanLendingDetailPage: repayments", () => {
  it("[FR-8.3] [FR-8.6] a repayment starts at what's left, and settling celebrates", async () => {
    renderPage();
    const dialog = await openRepayment();
    expect((within(dialog).getByLabelText("Amount") as HTMLInputElement).value).toBe("2,000");
    expect(within(dialog).getByText("Up to ₹2,000")).toBeTruthy();

    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(sent("POST", "/repayments")?.body).toEqual({
        version: 3,
        amount: 200_000,
        date: "2026-11-24",
        idempotencyKey: expect.any(String),
      }),
    );
    expect(celebrate).toHaveBeenCalledWith("big", "All settled with Rahul");
    expect(toast.success).not.toHaveBeenCalled();
  });

  it("[FR-8.3] a partial repayment toasts Repayment saved", async () => {
    repayReply = () => lendingResponse({ totalRepaid: 350_000, remaining: 150_000, version: 4 });
    renderPage();
    const dialog = await openRepayment();
    const amount = within(dialog).getByLabelText("Amount");
    await userEvent.clear(amount);
    await userEvent.type(amount, "500");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Repayment saved"));
    expect(celebrate).not.toHaveBeenCalled();
  });
});

describe("PlanLendingDetailPage: repayment limits and fixes", () => {
  it("[FR-8.4] shows the server's repayment limit under the amount", async () => {
    repayReply = () =>
      new ApiFailure(422, "RULE_VIOLATION", "A repayment can't be more than the amount left.");
    renderPage();
    const dialog = await openRepayment();
    const amount = within(dialog).getByLabelText("Amount");
    await userEvent.clear(amount);
    await userEvent.type(amount, "9000");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await within(dialog).findByText("A repayment can't be more than the amount left."),
    ).toBeTruthy();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it("[FR-8.10] [FR-8.13] fixes a repayment, or deletes it", async () => {
    renderPage();
    await userEvent.click(
      await screen.findByRole("button", { name: "Edit repayment of ₹2,000 on 15 Nov 2026" }),
    );
    let dialog = await screen.findByRole("dialog", { name: "Edit repayment" });
    const amount = within(dialog).getByLabelText("Amount");
    await userEvent.clear(amount);
    await userEvent.type(amount, "1500");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Repayment updated"));
    expect(sent("PATCH", `/repayments/${LATEST?.id}`)?.body).toEqual({
      version: 3,
      amount: 150_000,
      date: "2026-11-15",
    });

    await userEvent.click(
      screen.getByRole("button", { name: "Edit repayment of ₹2,000 on 15 Nov 2026" }),
    );
    dialog = await screen.findByRole("dialog", { name: "Edit repayment" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete repayment" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Repayment deleted"));
    expect(sent("DELETE", `/repayments/${LATEST?.id}`)?.body).toEqual({ version: 3 });
  });
});

describe("PlanLendingDetailPage: editing", () => {
  it("[FR-8.12] direction can't change once there are repayments", async () => {
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit lending record" });

    expect(within(dialog).getByRole("radio", { name: "I borrowed" }).hasAttribute("disabled")).toBe(
      true,
    );
    expect(
      within(dialog).getByText("This record has repayments, so lent or borrowed can't change."),
    ).toBeTruthy();
  });
});
