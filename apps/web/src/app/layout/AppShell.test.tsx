// @vitest-environment jsdom
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { domAnimation, LazyMotion } from "motion/react";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AddButton } from "@/components/AddButton.js";
import { OfflineBanner } from "@/components/OfflineBanner.js";
import { PageFrame } from "@/components/PageFrame.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { AppShell } from "./AppShell.js";
import { NAV_ITEMS } from "./NavItems.js";
import { SectionButtons } from "./SectionButtons.js";
import { Sidebar } from "./Sidebar.js";

vi.mock("@/lib/use-media-query.js", () => ({ useMediaQuery: vi.fn() }));
// The real drawer preloads the form with a dynamic import that can finish after a test ends.
vi.mock("./AddTransactionDrawer.js", () => ({ AddTransactionDrawer: () => null }));
vi.mock("@/features/transactions/components/TransactionFormOnDemand.js", () => ({
  preloadAddTransactionForm: () => undefined,
}));

afterEach(() => {
  vi.restoreAllMocks();
});

function withRouter(element: ReactNode, path = "/") {
  const r = createMemoryRouter([{ path: "*", element: <>{element}</> }], {
    initialEntries: [path],
  });
  return (
    <LazyMotion features={domAnimation}>
      <RouterProvider router={r} />
    </LazyMotion>
  );
}

function renderAppShell(isDesktop: boolean, path = "/", page: ReactNode = <div>Content</div>) {
  vi.mocked(useMediaQuery).mockReturnValue(isDesktop);
  const r = createMemoryRouter(
    [
      {
        element: <AppShell />,
        children: [{ path: "*", element: page }],
      },
    ],
    { initialEntries: [path] },
  );
  render(
    <LazyMotion features={domAnimation}>
      <RouterProvider router={r} />
    </LazyMotion>,
  );
  return r;
}

// ─── Sections on Home ────────────────────────────────────────────────────────

describe("SectionButtons", () => {
  it("[FR-12.1] Home has round buttons to History, Reports, Plan and Settings on a phone", () => {
    render(withRouter(<SectionButtons />));
    const links = screen
      .getAllByRole("link")
      .map((link) => [link.title, link.getAttribute("href")]);
    expect(links).toEqual([
      ["History", "/transactions"],
      ["Reports", "/reports"],
      ["Plan", "/plan/bills"],
      ["Settings", "/settings"],
    ]);
  });
});

// ─── Sidebar ─────────────────────────────────────────────────────────────────

describe("Sidebar", () => {
  it("[FR-12.1] renders all five navigation sections", () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    render(withRouter(<Sidebar />));
    expect(screen.getByText("Home")).toBeDefined();
    expect(screen.getByText("History")).toBeDefined();
    expect(screen.getByText("Reports")).toBeDefined();
    expect(screen.getByText("Plan")).toBeDefined();
    expect(screen.getByText("Settings")).toBeDefined();
  });

  it("[FR-12.1] marks the active section with aria-current=page", () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    render(withRouter(<Sidebar />, "/transactions"));
    const link = screen.getByText("History").closest("a");
    expect(link?.getAttribute("aria-current")).toBe("page");
  });
});

// ─── AppShell layouts (FR-3.2, FR-3.3, FR-4.6, FR-12.2) ─────────────────────

describe("AppShell phone layout", () => {
  const actions = () => screen.queryAllByRole("region", { name: "Actions" });

  it("[FR-3.2] [FR-12.1] has no tab bar", () => {
    renderAppShell(false);
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("[FR-3.2] [FR-4.6] [FR-12.2] a page's Add is in the bottom part, outside what scrolls", () => {
    renderAppShell(false, "/", <PageFrame title="Home" actions={<AddButton size="wide" />} />);
    const add = screen.getByRole("button", { name: "Add expense" });
    expect(actions()).toHaveLength(1);
    expect(actions()[0]?.contains(add)).toBe(true);
    expect(screen.getByRole("main").contains(add)).toBe(false);
  });

  it("[FR-12.2] a page with nothing to press has no bottom part", () => {
    renderAppShell(false, "/settings", <PageFrame title="Settings" />);
    expect(actions()).toHaveLength(0);
  });

  it("[FR-12.2] a page that is leaving takes its bottom part with it", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    const page = (title: string) => (
      <PageFrame title={title} actions={<button type="button">{title}</button>} />
    );
    const router = createMemoryRouter([
      {
        element: <AppShell />,
        children: [
          { path: "/", element: page("First") },
          { path: "/next", element: page("Next") },
        ],
      },
    ]);
    render(
      <LazyMotion features={domAnimation}>
        <RouterProvider router={router} />
      </LazyMotion>,
    );
    const most = { panels: 0 };
    const watcher = new MutationObserver(() => {
      most.panels = Math.max(most.panels, actions().length);
    });
    watcher.observe(document.body, { childList: true, subtree: true });
    await act(() => router.navigate("/next"));
    await screen.findByRole("button", { name: "Next" });
    watcher.disconnect();
    expect(most.panels).toBe(1);
    expect(screen.queryByRole("button", { name: "First" })).toBeNull();
  });
});

describe("AppShell desktop layout", () => {
  it("[FR-3.3] [FR-4.6] [FR-12.1] [FR-12.2] the laptop sidebar holds the sections and Add", () => {
    renderAppShell(true, "/", <PageFrame title="Home" actions={<AddButton size="wide" />} />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getAllByRole("link")).toHaveLength(5);
    expect(within(nav).getByRole("button", { name: "Add expense" })).toBeDefined();
    expect(screen.getAllByRole("button", { name: "Add expense" })).toHaveLength(1);
  });

  it("[FR-12.1] desktop layout: the app's name appears once", () => {
    renderAppShell(true);
    expect(screen.getAllByText("Outgo")).toHaveLength(1);
  });
});

describe("Sidebar folding", () => {
  afterEach(() => localStorage.clear());

  it("[FR-12.1] folds to icons that keep their names, and remembers it on this device", () => {
    const first = render(withRouter(<Sidebar />));
    fireEvent.click(screen.getByRole("button", { name: "Collapse sidebar" }));
    expect(screen.queryByText("Outgo")).toBeNull();
    first.unmount();

    render(withRouter(<Sidebar />));
    for (const { label } of NAV_ITEMS) {
      expect(screen.getByRole("link", { name: label }).title).toBe(label);
    }
    fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
    expect(screen.getByText("Outgo")).toBeDefined();
  });
});

describe("AppShell page transitions", () => {
  it("[FR-12.1] a leaving page keeps showing itself while it fades, not a second copy of the next", async () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    const r = createMemoryRouter(
      [
        {
          element: <AppShell />,
          children: [
            { path: "/", element: <p>First page</p> },
            { path: "/next", element: <p>Next page</p> },
          ],
        },
      ],
      { initialEntries: ["/"] },
    );
    render(
      <LazyMotion features={domAnimation}>
        <RouterProvider router={r} />
      </LazyMotion>,
    );

    await act(() => r.navigate("/next"));

    // While the first page fades out, it is still the first page.
    expect(screen.getByText("First page")).toBeDefined();
    expect(screen.queryByText("Next page")).toBeNull();
    expect(await screen.findByText("Next page")).toBeDefined();
    expect(screen.getAllByText("Next page")).toHaveLength(1);
    expect(screen.queryByText("First page")).toBeNull();
  });
});

// ─── OfflineBanner (FR-3.8) ───────────────────────────────────────────────────

describe("OfflineBanner", () => {
  it("[FR-3.8] is hidden when online", () => {
    vi.stubGlobal("navigator", { ...navigator, onLine: true });
    render(withRouter(<OfflineBanner />));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("[FR-3.8] shows the offline message when the browser goes offline", () => {
    vi.stubGlobal("navigator", { ...navigator, onLine: true });
    render(withRouter(<OfflineBanner />));
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByText("You're offline. Changes won't save until you're back.")).toBeDefined();
  });

  it("[FR-3.8] hides the banner when the browser comes back online", () => {
    vi.stubGlobal("navigator", { ...navigator, onLine: false });
    render(withRouter(<OfflineBanner />));
    expect(screen.getByRole("status")).toBeDefined();
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("AppShell: the first page opened", () => {
  it("[FR-3.4] shows before the animation code arrives", () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    const router = createMemoryRouter([
      { element: <AppShell />, children: [{ path: "*", element: <div>Content</div> }] },
    ]);
    render(
      <LazyMotion features={() => new Promise(() => undefined)}>
        <RouterProvider router={router} />
      </LazyMotion>,
    );
    expect(screen.getByText("Content").parentElement?.style.opacity).not.toBe("0");
  });
});
