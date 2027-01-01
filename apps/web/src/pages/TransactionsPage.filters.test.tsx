// @vitest-environment jsdom
import { TRANSACTION_SEARCH_MAX } from "@money-manager/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider, useLocation } from "react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
// Loaded up front: the page loads it on demand, and compiling it mid-test can outlast a wait.
import "@/features/transactions/components/TransactionFilterPanel.js";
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
const urlSearch = () => screen.getByRole("status", { name: "URL search" }).textContent;

describe("TransactionsPage: search and filters", () => {
  it("[FR-5.10] a link with filters opens the list filtered, with the filters shown", async () => {
    renderPage(`?q=swi&categoryId=${FOOD}&from=2026-11-01`);

    await screen.findByRole("button", { name: /Swiggy/ });
    expect(lastList()).toBe(`/api/v1/transactions?from=2026-11-01&categoryId=${FOOD}&q=swi`);
    expect((screen.getByLabelText("Search") as HTMLInputElement).value).toBe("swi");
    expect(screen.getByRole("button", { name: "Filters (2)" }).getAttribute("aria-expanded")).toBe(
      "true",
    );
    const food = await screen.findByRole("button", { name: "Food" });
    expect(food.getAttribute("aria-pressed")).toBe("true");
  });

  it("[FR-5.10] typing a search filters the list once typing pauses, and keeps it in the URL", async () => {
    renderPage();
    await screen.findByRole("button", { name: /Swiggy/ });

    await userEvent.type(screen.getByLabelText("Search"), "50% off");

    await waitFor(() => expect(lastList()).toBe("/api/v1/transactions?q=50%25+off"));
    expect(urlSearch()).toBe("?q=50%25+off");
  });

  it("[FR-5.10] a category and dates filter the list; Clear removes every filter", async () => {
    renderPage();
    await screen.findByRole("button", { name: /Swiggy/ });

    await userEvent.click(screen.getByRole("button", { name: "Filters" }));
    await userEvent.click(await screen.findByRole("button", { name: "Food" }));
    await waitFor(() => expect(lastList()).toBe(`/api/v1/transactions?categoryId=${FOOD}`));
    await userEvent.type(screen.getByLabelText("Search"), "swi");
    await waitFor(() => expect(urlSearch()).toBe(`?categoryId=${FOOD}&q=swi`));

    await userEvent.click(screen.getByRole("button", { name: "Clear" }));

    await waitFor(() => expect(lastList()).toBe("/api/v1/transactions"));
    expect(urlSearch()).toBe("");
    expect((screen.getByLabelText("Search") as HTMLInputElement).value).toBe("");
  });

  it("[FR-5.10] picking an end before the start keeps the end and clears the start", async () => {
    renderPage("?from=2026-11-24");
    const end = await screen.findByRole("group", { name: "To" });

    await userEvent.click(within(end).getByRole("button", { name: "Yesterday" }));

    await waitFor(() => expect(urlSearch()).toBe("?to=2026-11-23"));
    expect(lastList()).toBe("/api/v1/transactions?to=2026-11-23");
  });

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
    const search = (await screen.findByLabelText("Search")) as HTMLInputElement;

    await userEvent.click(search);
    await userEvent.paste("x".repeat(TRANSACTION_SEARCH_MAX + 5));

    expect(search.value).toHaveLength(TRANSACTION_SEARCH_MAX);
    expect(screen.queryByText(new RegExp(`/${TRANSACTION_SEARCH_MAX}$`))).toBeNull();
  });
});
