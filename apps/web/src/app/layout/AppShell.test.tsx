// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ArrowLeftRight } from "lucide-react";
import { domAnimation, LazyMotion } from "motion/react";
import type { ReactNode } from "react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OfflineBanner } from "@/components/OfflineBanner.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { AppShell } from "./AppShell.js";
import { BottomNav } from "./BottomNav.js";
import { NAV_ITEMS } from "./NavItems.js";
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

function renderAppShell(isDesktop: boolean, path = "/") {
  vi.mocked(useMediaQuery).mockReturnValue(isDesktop);
  const r = createMemoryRouter(
    [
      {
        element: <AppShell />,
        children: [{ path: "*", element: <div>Content</div> }],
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

// ─── BottomNav ────────────────────────────────────────────────────────────────

describe("BottomNav", () => {
  it("[FR-12.1] renders all five navigation sections", () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    render(withRouter(<BottomNav />));
    expect(screen.getByText("Home")).toBeDefined();
    expect(screen.getByText("Transactions")).toBeDefined();
    expect(screen.getByText("Reports")).toBeDefined();
    expect(screen.getByText("Plan")).toBeDefined();
    expect(screen.getByText("Settings")).toBeDefined();
  });

  it("[FR-12.1] shows two arrows for Transactions, not a receipt with a dollar sign", () => {
    const transactions = NAV_ITEMS.find((item) => item.label === "Transactions");
    expect(transactions?.icon).toBe(ArrowLeftRight);
  });

  it("[FR-12.1] marks the active section with aria-current=page", () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    render(withRouter(<BottomNav />, "/reports"));
    const link = screen.getByText("Reports").closest("a");
    expect(link?.getAttribute("aria-current")).toBe("page");
  });

  it("[FR-12.1] does not mark an inactive section as current", () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    render(withRouter(<BottomNav />, "/reports"));
    const link = screen.getByText("Home").closest("a");
    expect(link?.getAttribute("aria-current")).toBeNull();
  });

  it("[FR-12.1] marks Plan active for any /plan/* path", () => {
    vi.mocked(useMediaQuery).mockReturnValue(false);
    render(withRouter(<BottomNav />, "/plan/goals"));
    const link = screen.getByText("Plan").closest("a");
    expect(link?.getAttribute("aria-current")).toBe("page");
  });
});

// ─── Sidebar ─────────────────────────────────────────────────────────────────

describe("Sidebar", () => {
  it("[FR-12.1] renders all five navigation sections", () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    render(withRouter(<Sidebar />));
    expect(screen.getByText("Home")).toBeDefined();
    expect(screen.getByText("Transactions")).toBeDefined();
    expect(screen.getByText("Reports")).toBeDefined();
    expect(screen.getByText("Plan")).toBeDefined();
    expect(screen.getByText("Settings")).toBeDefined();
  });

  it("[FR-12.1] marks the active section with aria-current=page", () => {
    vi.mocked(useMediaQuery).mockReturnValue(true);
    render(withRouter(<Sidebar />, "/transactions"));
    const link = screen.getByText("Transactions").closest("a");
    expect(link?.getAttribute("aria-current")).toBe("page");
  });
});

// ─── AppShell layouts (FR-3.2, FR-3.3, FR-4.6, FR-12.2) ─────────────────────

describe("AppShell phone layout", () => {
  it("[FR-3.2] [FR-4.6] [FR-12.2] phone layout: FAB is visible for fast one-hand add", () => {
    renderAppShell(false);
    expect(screen.getByRole("button", { name: /add transaction/i })).toBeDefined();
  });

  it("[FR-3.2] phone layout: bottom nav is visible", () => {
    renderAppShell(false);
    expect(screen.getByRole("navigation", { name: /main navigation/i })).toBeDefined();
  });
});

describe("AppShell phone Add button while scrolling", () => {
  /** Scrolls the page to `top`; jsdom has no layout, so the page's size is set by hand. */
  function scrollTo(top: number) {
    const main = screen.getByRole("main");
    Object.defineProperties(main, {
      scrollHeight: { value: 2000, configurable: true },
      clientHeight: { value: 800, configurable: true },
    });
    main.scrollTop = top;
    fireEvent.scroll(main);
  }
  const addButton = () => screen.getByRole("button", { name: "Add transaction" });
  const isHidden = () => addButton().closest(".pointer-events-none") !== null;

  it("[FR-12.2] hides while I scroll down and comes back when I scroll up", () => {
    renderAppShell(false);
    expect(isHidden()).toBe(false);
    scrollTo(300);
    expect(isHidden()).toBe(true);
    scrollTo(280);
    expect(isHidden()).toBe(false);
  });

  it("[FR-12.2] stays hidden when the page bounces at its end", () => {
    renderAppShell(false);
    scrollTo(1200);
    scrollTo(1240);
    scrollTo(1200);
    expect(isHidden()).toBe(true);
  });

  it("[FR-12.2] comes back when it gets the keyboard focus", () => {
    renderAppShell(false);
    scrollTo(300);
    act(() => addButton().focus());
    expect(isHidden()).toBe(false);
  });

  it("[FR-12.2] is there again on another screen", async () => {
    const router = renderAppShell(false);
    scrollTo(300);
    await act(() => router.navigate("/reports"));
    expect(isHidden()).toBe(false);
  });

  it("[FR-12.2] is still there when I return to the screen I had scrolled", async () => {
    const router = renderAppShell(false);
    scrollTo(300);
    await act(() => router.navigate("/reports"));
    await act(() => router.navigate("/"));
    expect(isHidden()).toBe(false);
  });
});

describe("AppShell desktop layout", () => {
  it("[FR-3.3] [FR-4.6] [FR-12.2] desktop layout: sidebar and Add button in top bar are visible", () => {
    renderAppShell(true);
    expect(screen.getByRole("navigation", { name: /main navigation/i })).toBeDefined();
    expect(screen.getByRole("button", { name: /add/i })).toBeDefined();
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
