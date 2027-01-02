import { expect, type Page, test } from "@playwright/test";

/** Opens Home with its figures changed on the way from the server. */
async function openHome(page: Page, width: number, change: (home: HomeData) => void = () => {}) {
  await page.setViewportSize({ width, height: 800 });
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
  await page.route("**/api/v1/home", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    body.data.hasTransactions = true;
    change(body.data);
    await route.fulfill({ response, json: body });
  });
  await page.goto("/");
}

type HomeData = {
  balance: number;
  periods: Record<"month" | "week" | "day", { spent: number; bars: { spent: number }[] }>;
};

const spending = (page: Page) => page.getByRole("region", { name: "Spending" });

test("[FR-12.3] swiping Home's card changes the cards below", async ({ page }) => {
  await openHome(page, 390);
  await expect(page.getByRole("button", { name: "Month" })).toHaveAttribute("aria-pressed", "true");
  const card = await spending(page).getByRole("group", { name: "Period" }).boundingBox();
  if (card === null) throw new Error("The swipe card isn't on screen");

  // A sideways wheel moves it as a finger does, and the card settles on the next page.
  await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
  await page.mouse.wheel(260, 0);

  await expect(page.getByRole("button", { name: "This week" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Today" }).click();
  await expect(page.getByRole("button", { name: "Today" })).toHaveAttribute("aria-pressed", "true");
  await expect(spending(page).getByText("Spent today")).toBeInViewport({ ratio: 1 });
});

test("[FR-12.3] [FR-14.1] the largest amounts aren't cut off on a small phone", async ({
  page,
}) => {
  await openHome(page, 320, (home) => {
    home.periods.month.spent = 99_99_999_99;
    home.balance = -99_99_999_99;
  });
  await expect(spending(page).getByText("₹99,99,999.99")).toBeVisible();
  for (const text of ["₹99,99,999.99", "−₹99,99,999.99"]) {
    const amount = page.getByText(text, { exact: true });
    await expect(amount).toBeInViewport({ ratio: 1 });
    // Inside the page's margin and the card's padding, on both sides.
    const box = await amount.boundingBox();
    expect(box?.x, text).toBeGreaterThan(24);
    expect((box?.x ?? 0) + (box?.width ?? 0), text).toBeLessThan(320 - 24);
  }
});

test("[FR-12.3] the amount follows me into the bottom part, and back", async ({ page }) => {
  await openHome(page, 390, (home) => {
    home.periods.month.spent = 12_345_00;
  });
  const bottom = page.getByRole("region", { name: "Actions" });
  await expect(spending(page).getByText("₹12,345")).toBeVisible();
  await expect(bottom.getByText("₹12,345")).toHaveCount(0);
  await page.getByRole("main").evaluate((main) => {
    // Room to scroll even when the account has little in it.
    main.firstElementChild?.setAttribute("style", "min-height: 1600px");
    main.scrollTo(0, 700);
  });
  await expect(bottom.getByText("₹12,345")).toBeInViewport({ ratio: 1 });
  await expect(bottom.getByRole("button", { name: "Add expense" })).toBeInViewport({ ratio: 1 });
  await page.getByRole("main").evaluate((main) => main.scrollTo(0, 0));
  await expect(bottom.getByText("₹12,345")).toHaveCount(0);
});

test("[FR-12.3] a laptop has a Month, Week, Day switch", async ({ page }) => {
  await openHome(page, 1280);
  await page.getByRole("radio", { name: "Day", exact: true }).click();
  await expect(spending(page).getByText("Spent today")).toBeVisible();
  await expect(spending(page).getByText(/^Spent in/)).toHaveCount(0);
});
