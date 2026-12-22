// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { goalResponse, stubApi } from "./goal-test-server.js";
import PlanGoalDetailPage from "./PlanGoalDetailPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
const celebrate = vi.hoisted(() => vi.fn());
vi.mock("@/lib/celebrate.js", () => ({ celebrate }));

const GOAL_PATH = "/goals/6730f1a2b3c4d5e6f7a8b9f1";
const COMPLETED = {
  saved: 2_000_000,
  remaining: 0,
  percent: 100,
  status: "completed",
  completedAt: "2026-11-24T10:00:00.000Z",
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderDetail() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path: "/plan/goals/:id", element: <PlanGoalDetailPage /> },
      { path: "/plan/goals", element: <p>Goals list</p> },
    ],
    { initialEntries: ["/plan/goals/6730f1a2b3c4d5e6f7a8b9f1"] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("PlanGoalDetailPage adding money", () => {
  it("[FR-6.6] [FR-6.7] reaching the target completes the goal at once, with confetti", async () => {
    let goal = goalResponse();
    const calls = stubApi({
      [GOAL_PATH]: () => goal,
      [`POST ${GOAL_PATH}/contributions`]: () => {
        goal = goalResponse({ ...COMPLETED, version: 4 });
        return goal;
      },
    });
    renderDetail();

    await userEvent.click(await screen.findByRole("button", { name: "Add money" }));
    const dialog = await screen.findByRole("dialog", { name: "Add money to Goa trip" });
    await userEvent.type(within(dialog).getByLabelText("Amount"), "6000");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(celebrate).toHaveBeenCalledWith("big", "Goa trip complete!"));
    expect(toast.success).toHaveBeenCalledWith("Added to Goa trip");
    expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
      version: 3,
      amount: 600_000,
      date: "2026-11-24",
    });
    expect(await screen.findByText("Completed")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add money" }).hasAttribute("disabled")).toBe(true);
  });
});

describe("PlanGoalDetailPage changes", () => {
  it("[FR-6.6] lowering the target to the saved amount completes the goal", async () => {
    const calls = stubApi({
      [GOAL_PATH]: () => goalResponse(),
      [`PATCH ${GOAL_PATH}`]: () =>
        goalResponse({ ...COMPLETED, targetAmount: 1_400_000, saved: 1_400_000 }),
    });
    renderDetail();

    await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit goal" });
    const target = within(dialog).getByLabelText("Target");
    await userEvent.clear(target);
    await userEvent.type(target, "14000");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(celebrate).toHaveBeenCalledWith("big", "Goa trip complete!"));
    expect(calls.find((c) => c.method === "PATCH")?.body).toMatchObject({
      version: 3,
      targetAmount: 1_400_000,
    });
  });

  it("[FR-6.7] deleting a contribution from a completed goal can reopen it, without confetti", async () => {
    let goal = goalResponse(COMPLETED);
    stubApi({
      [GOAL_PATH]: () => goal,
      [`DELETE ${GOAL_PATH}/contributions/6730f1a2b3c4d5e6f7a8b9c2`]: () => {
        goal = goalResponse({ version: 4 });
        return goal;
      },
    });
    renderDetail();

    await userEvent.click(await screen.findByRole("button", { name: /on 4 Nov 2026/ }));
    const dialog = await screen.findByRole("dialog", { name: "Edit contribution" });
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete contribution" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Contribution deleted"));
    expect(celebrate).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByText("Completed")).toBeNull());
  });

  it("[FR-6.12] deleting the goal asks first, saying its contributions go too", async () => {
    const calls = stubApi({
      [GOAL_PATH]: () => goalResponse(),
      [`DELETE ${GOAL_PATH}`]: () => ({ id: "x" }),
    });
    renderDetail();

    await userEvent.click(await screen.findByRole("button", { name: "Delete goal" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete Goa trip?" });
    expect(
      within(dialog).getByText("Its 2 contributions will be deleted too. This can't be undone."),
    ).toBeTruthy();
    await userEvent.click(within(dialog).getByRole("button", { name: "Delete goal" }));

    expect(await screen.findByText("Goals list")).toBeTruthy();
    expect(calls.find((c) => c.method === "DELETE")?.body).toEqual({ version: 3 });
  });
});
