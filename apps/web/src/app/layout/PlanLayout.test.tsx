// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import { domAnimation, LazyMotion } from "motion/react";
import { useEffect } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { BottomSlotContext } from "@/lib/bottom-slot.js";
import { AppShell } from "./AppShell.js";
import { PlanLayout } from "./PlanLayout.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: () => true }));
vi.mock("./AddTransactionDrawer.js", () => ({ AddTransactionDrawer: () => null }));
vi.mock("@/features/transactions/components/TransactionFormOnDemand.js", () => ({
  preloadTransactionForms: () => undefined,
}));

const mounted = vi.fn();

function Page({ name }: { name: string }) {
  useEffect(() => mounted(name), [name]);
  return <p>{name}</p>;
}

it("[FR-3.8] [FR-12.1] a page fading out isn't rebuilt when the Plan tabs come or go", async () => {
  const router = createMemoryRouter(
    [
      {
        element: <AppShell />,
        children: [
          {
            path: "/plan",
            children: [
              {
                path: "goals",
                element: (
                  <PlanLayout onNew={() => undefined}>
                    <Page name="Goals list" />
                  </PlanLayout>
                ),
              },
              { path: "goals/:id", element: <Page name="One goal" /> },
            ],
          },
        ],
      },
    ],
    { initialEntries: ["/plan/goals/g1"] },
  );
  render(
    <LazyMotion features={domAnimation}>
      <RouterProvider router={router} />
    </LazyMotion>,
  );
  expect(screen.queryByRole("tab")).toBeNull();

  await router.navigate("/plan/goals");
  await waitFor(() => expect(screen.getByText("Goals list")).toBeDefined());
  expect(screen.getAllByRole("tab")).toHaveLength(3);

  await router.navigate("/plan/goals/g1");
  await waitFor(() => expect(screen.getByText("One goal")).toBeDefined());

  expect(mounted.mock.calls.flat()).toEqual(["One goal", "Goals list", "One goal"]);
});

it("[FR-12.6] the switch, New and Add are in the bottom part on a phone", () => {
  const slot = document.body.appendChild(document.createElement("div"));
  const router = createMemoryRouter(
    [{ path: "/plan/goals", element: <PlanLayout onNew={() => undefined}>Goals list</PlanLayout> }],
    { initialEntries: ["/plan/goals"] },
  );
  render(
    <BottomSlotContext.Provider value={slot}>
      <RouterProvider router={router} />
    </BottomSlotContext.Provider>,
  );

  const actions = within(screen.getByRole("region", { name: "Actions" }));
  expect(actions.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
    "Bills",
    "Goals",
    "Lending",
  ]);
  expect(actions.getByRole("button", { name: "New" })).toBeTruthy();
  expect(actions.getByRole("button", { name: "Add expense" })).toBeTruthy();
  expect(screen.getAllByRole("tab")).toHaveLength(3);
  slot.remove();
});

it("[FR-12.6] the open Plan tab controls a panel named after it, holding its list", () => {
  const router = createMemoryRouter(
    [
      {
        path: "/plan/goals",
        element: (
          <PlanLayout onNew={() => undefined}>
            <Page name="Goals list" />
          </PlanLayout>
        ),
      },
    ],
    { initialEntries: ["/plan/goals"] },
  );
  render(<RouterProvider router={router} />);

  const panel = screen.getByRole("tabpanel", { name: "Goals" });
  expect(panel.textContent).toBe("Goals list");
  expect(screen.getByRole("tab", { selected: true }).getAttribute("aria-controls")).toBe(panel.id);
});
