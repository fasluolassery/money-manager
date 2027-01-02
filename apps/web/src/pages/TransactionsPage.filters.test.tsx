// @vitest-environment jsdom
import { TRANSACTION_SEARCH_MAX } from "@money-manager/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Loaded up front: the page loads it on demand, and compiling it mid-test can outlast a wait.
import "@/features/transactions/components/SearchForm.js";
import TransactionsPage from "./TransactionsPage.js";
import {
  type Call,
  FOOD,
  stubTransactionsApi,
  transaction,
} from "./transactions/transactions-test-server.js";

// The medium layout (UI.md 4.8); the wide one has its own tests.
vi.mock("@/lib/use-media-query.js", () => ({
  useMediaQuery: (query: string) => query === "(min-width: 768px)",
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const SWIGGY = transaction("6730f1a2b3c4d5e6f7a8b9a1", "2026-11-24", { payee: "Swiggy" });

let calls: Call[];
let items: object[];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-24T10:00:00.000Z"));
  items = [SWIGGY];
  calls = stubTransactionsApi((call) =>
    call.method === "GET" && call.url.startsWith("/api/v1/transactions")
      ? { items, nextCursor: null }
      : undefined,
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** Shows the URL's search, as a refresh or a shared link would carry it. */
function Search() {
  return <output aria-label="URL search">{useLocation().search}</output>;
}

function renderPage(search = "") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        path: "/transactions",
        element: (
          <>
            <TransactionsPage />
            <Search />
          </>
        ),
      },
    ],
    { initialEntries: [`/transactions${search}`] },
  );
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

const lastList = () =>
  calls.filter((c) => c.method === "GET" && c.url.startsWith("/api/v1/transactions")).at(-1)?.url;
const urlSearch = () =>
  screen.getByRole("status", { name: "URL search", hidden: true }).textContent;

async function openSearch(name = "Search or filter") {
  await userEvent.click(await screen.findByRole("button", { name }));
  const page = await screen.findByRole("dialog", { name: "Search and filter" });
  await within(page).findByLabelText("Search");
  return within(page);
}

describe("TransactionsPage: search and filters", () => {
  it("[FR-5.10] Search or filter opens a page, and Show expenses applies it", async () => {
    renderPage();
    const page = await openSearch();
    await userEvent.type(page.getByLabelText("Search"), "50% off");
    await userEvent.click(await page.findByRole("button", { name: "Food" }));
    expect(urlSearch()).toBe("");

    await userEvent.click(page.getByRole("button", { name: "Show expenses" }));

    await waitFor(() =>
      expect(lastList()).toBe(`/api/v1/transactions?categoryId=${FOOD}&q=50%25+off`),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("[FR-5.10] a link with filters says how many are on, and the page shows them", async () => {
    renderPage(`?q=swi&categoryId=${FOOD}&from=2026-11-01`);

    await screen.findByRole("button", { name: /Swiggy/ });
    expect(lastList()).toBe(`/api/v1/transactions?from=2026-11-01&categoryId=${FOOD}&q=swi`);
    const page = await openSearch("Search or filter (3)");
    expect((page.getByLabelText("Search") as HTMLInputElement).value).toBe("swi");
    const food = await page.findByRole("button", { name: "Food" });
    expect(food.getAttribute("aria-pressed")).toBe("true");
    expect(page.getByRole("button", { name: "From 1 Nov 2026" })).toBeTruthy();
    expect(page.getByRole("button", { name: "To Any date" })).toBeTruthy();
  });

  it("[FR-5.10] Clear empties them, and a category can be tapped off", async () => {
    renderPage(`?q=swi&categoryId=${FOOD}&from=2026-11-01`);
    const page = await openSearch("Search or filter (3)");
    const food = await page.findByRole("button", { name: "Food" });
    await userEvent.click(food);
    expect(food.getAttribute("aria-pressed")).toBe("false");

    await userEvent.click(page.getByRole("button", { name: "Clear" }));
    expect((page.getByLabelText("Search") as HTMLInputElement).value).toBe("");
    expect(page.getByRole("button", { name: "From Any date" })).toBeTruthy();
    await userEvent.click(page.getByRole("button", { name: "Show expenses" }));

    await waitFor(() => expect(lastList()).toBe("/api/v1/transactions"));
    expect(urlSearch()).toBe("");
  });

  it("[FR-5.10] picking an end before the start keeps the end and clears the start", async () => {
    renderPage("?from=2026-11-24");
    const page = await openSearch("Search or filter (1)");

    await userEvent.click(page.getByRole("button", { name: "To Any date" }));
    await userEvent.click(await screen.findByRole("button", { name: /November 23rd, 2026/ }));
    expect(page.getByRole("button", { name: "From Any date" })).toBeTruthy();
    await userEvent.click(page.getByRole("button", { name: "Show expenses" }));

    await waitFor(() => expect(urlSearch()).toBe("?to=2026-11-23"));
    expect(lastList()).toBe("/api/v1/transactions?to=2026-11-23");
  });
});

describe("TransactionsPage: filters in the address", () => {
  it("[FR-5.10] says so when nothing matches, and offers to clear", async () => {
    items = [];
    renderPage("?q=zzz");

    expect(await screen.findByText("No matches. Try a different search.")).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(urlSearch()).toBe(""));
  });

  it("[FR-5.10] a link with a bad filter value ignores it rather than failing", async () => {
    renderPage("?categoryId=nope&from=2026-11-10&to=2026-11-01");

    await screen.findByRole("button", { name: /Swiggy/ });
    expect(lastList()).toBe("/api/v1/transactions?from=2026-11-10");
  });
});

describe("TransactionsPage search limit", () => {
  it("[FR-5.10] cuts a long search at its limit, without a character counter", async () => {
    renderPage();
    const page = await openSearch();
    const search = page.getByLabelText("Search") as HTMLInputElement;

    await userEvent.click(search);
    await userEvent.paste("x".repeat(TRANSACTION_SEARCH_MAX + 5));

    expect(search.value).toHaveLength(TRANSACTION_SEARCH_MAX);
    expect(screen.queryByText(new RegExp(`/${TRANSACTION_SEARCH_MAX}$`))).toBeNull();
  });
});
