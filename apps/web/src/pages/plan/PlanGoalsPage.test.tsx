// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { goalResponse, stubApi } from "./goal-test-server.js";
import PlanGoalsPage from "./PlanGoalsPage.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const GOA = goalResponse();
const LATE = goalResponse({
  id: "6730f1a2b3c4d5e6f7a8b9f2",
  name: "Bike service",
  icon: "bike",
  colour: "green",
  deadline: "2026-11-21",
  status: "overdue",
});
const DONE = goalResponse({
  id: "6730f1a2b3c4d5e6f7a8b9f3",
  name: "Emergency fund",
  saved: 1_000_000,
  targetAmount: 1_000_000,
  remaining: 0,
  percent: 100,
  status: "completed",
  deadline: null,
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderGoals() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: "/plan/goals", element: <PlanGoalsPage /> }], {
    initialEntries: ["/plan/goals"],
  });
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe("PlanGoalsPage", () => {
  it("[FR-12.6] [FR-6.6] [FR-6.7] lists active goals with progress and time left, then Completed", async () => {
    stubApi({ "status=active": () => [GOA, LATE], "status=completed": () => [DONE] });
    renderGoals();

    const active = await screen.findByRole("list", { name: "Active goals" });
    const [goa, late] = within(active).getAllByRole("link");
    expect(goa?.getAttribute("href")).toBe(`/plan/goals/${GOA.id}`);
    expect(within(goa as HTMLElement).getByText("₹14,000 of ₹20,000")).toBeTruthy();
    expect(within(goa as HTMLElement).getByText("₹6,000 to go · 45 days left")).toBeTruthy();
    const overdue = within(late as HTMLElement).getByText("3 days overdue");
    expect(overdue.classList.contains("text-alert")).toBe(true);
    const completed = screen.getByRole("region", { name: "Completed" });
    expect(within(completed).getByText("Emergency fund")).toBeTruthy();
    expect(within(completed).queryByText(/to go/)).toBeNull();
  });

  it("[FR-12.6] starts with what every goal has saved so far", async () => {
    stubApi({ "status=active": () => [GOA, LATE], "status=completed": () => [DONE] });
    renderGoals();

    const total = (await screen.findByText("Saved so far")).parentElement;
    expect(total?.textContent).toContain("₹38,000");
  });

  it("[FR-6.7] with no goals it invites me to add one", async () => {
    stubApi({ "status=active": () => [], "status=completed": () => [] });
    renderGoals();

    expect(await screen.findByText("Saving for something? Add a goal to track it.")).toBeTruthy();
  });

  it("[FR-6.1] New opens the goal form; saving creates the goal with the violet target and no deadline", async () => {
    const calls = stubApi({
      "status=active": () => [],
      "status=completed": () => [],
      "POST /goals": () =>
        goalResponse({ name: "Laptop", icon: "target", colour: "violet", deadline: null }),
    });
    renderGoals();

    await userEvent.click(await screen.findByRole("button", { name: "New" }));
    const dialog = await screen.findByRole("dialog", { name: "New goal" });
    await userEvent.type(within(dialog).getByLabelText("Name"), "Laptop");
    await userEvent.type(within(dialog).getByLabelText("Target"), "80000");
    await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Laptop saved"));
    expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
      name: "Laptop",
      icon: "target",
      colour: "violet",
      targetAmount: 8_000_000,
      deadline: null,
    });
  });
});

describe("PlanGoalsPage icons", () => {
  it("[FR-6.1] saves the icon and colour I choose for a goal", async () => {
    const calls = stubApi({
      "status=active": () => [],
      "status=completed": () => [],
      "POST /goals": () => goalResponse({ name: "Laptop" }),
    });
    renderGoals();

    await userEvent.click(await screen.findByRole("button", { name: "New" }));
    await userEvent.type(await screen.findByLabelText("Name"), "Laptop");
    await userEvent.type(screen.getByLabelText("Target"), "80000");
    await userEvent.click(screen.getByRole("button", { name: "Change icon: violet target" }));
    await userEvent.click(await screen.findByRole("button", { name: "Laptop" }));
    await userEvent.click(screen.getByRole("button", { name: "Blue" }));
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    await userEvent.click(await screen.findByRole("button", { name: "Save" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({
      icon: "laptop",
      colour: "blue",
    });
  });
});
