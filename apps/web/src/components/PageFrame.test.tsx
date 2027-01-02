// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createBrowserRouter, Link, Navigate, RouterProvider } from "react-router";
import { beforeEach, expect, it } from "vitest";
import { PlanLayout } from "@/app/layout/PlanLayout.js";
import { PageFrame } from "./PageFrame.js";

const plan = (name: string) => <PlanLayout onNew={() => undefined}>{name}</PlanLayout>;

/** The app's real history, as in a browser, opened at `path`. */
function openAt(path: string) {
  window.history.replaceState(null, "", path);
  const router = createBrowserRouter([
    {
      path: "/",
      element: (
        <PageFrame title="Home" back="never">
          <Link to="/reports">Reports</Link>
          <Link to="/plan/bills">Plan</Link>
        </PageFrame>
      ),
    },
    {
      path: "/reports",
      element: (
        <PageFrame title="Reports">
          <Link to="/settings">Settings</Link>
        </PageFrame>
      ),
    },
    { path: "/settings", element: <PageFrame title="Settings" /> },
    { path: "/plan", element: <Navigate to="/plan/bills" replace /> },
    { path: "/plan/bills", element: plan("Bills list") },
    { path: "/plan/goals", element: plan("Goals list") },
  ]);
  render(<RouterProvider router={router} />);
}

const back = () => userEvent.click(screen.getByRole("button", { name: "Back" }));
const title = (name: string) => screen.findByRole("heading", { level: 1, name });

beforeEach(() => window.history.replaceState(null, "", "/"));

it("[FR-12.1] Back returns to the page I came from", async () => {
  openAt("/");
  await userEvent.click(screen.getByRole("link", { name: "Reports" }));
  await userEvent.click(await screen.findByRole("link", { name: "Settings" }));
  await title("Settings");
  await back();
  await title("Reports");
  await back();
  await title("Home");
  expect(screen.queryByRole("button", { name: "Back" })).toBeNull();
});

it("[FR-12.1] Back goes Home when the page was opened directly", async () => {
  openAt("/settings");
  await back();
  await title("Home");
});

it("[FR-12.1] Back goes Home when the page I opened sent me on to another", async () => {
  openAt("/plan");
  await screen.findByText("Bills list");
  await back();
  await title("Home");
});

it("[FR-12.1] switching Plan tabs isn't a step for Back", async () => {
  openAt("/");
  await userEvent.click(screen.getByRole("link", { name: "Plan" }));
  await userEvent.click(await screen.findByRole("tab", { name: "Goals" }));
  await screen.findByText("Goals list");
  await back();
  await title("Home");
});
