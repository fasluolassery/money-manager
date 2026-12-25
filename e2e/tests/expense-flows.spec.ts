import { expect, type Page, test } from "@playwright/test";

/** The row of the transaction with this payee in the list. */
const row = (page: Page, payee: string) => page.getByRole("button", { name: new RegExp(payee) });

/** The `background` and `text` tokens (UI.md 4.1), as the browser reports them. */
const PAGE_COLOURS = {
  dark: { background: "rgb(23, 23, 28)", text: "rgb(244, 243, 247)" },
  light: { background: "rgb(250, 249, 252)", text: "rgb(28, 26, 34)" },
} as const;

async function expectPageColours(page: Page, theme: keyof typeof PAGE_COLOURS) {
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", PAGE_COLOURS[theme].background);
  await expect(body).toHaveCSS("color", PAGE_COLOURS[theme].text);
}

async function chooseTheme(page: Page, choice: string) {
  await page.goto("/settings");
  await page.getByRole("button", { name: /^Theme/ }).click();
  await page.getByRole("radio", { name: choice }).click();
  await expect(page.getByRole("button", { name: /^Theme/ })).toContainText(choice);
}

/** Label sizes from UI.md 4.2, and the Add button's place on the screen (UI.md 4.3). */
async function expectPhoneShell(page: Page) {
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByText("Transactions")).toHaveCSS("font-size", "12px");

  const add = page.getByRole("button", { name: "Add transaction" });
  const spaceBelowPage = await page
    .getByRole("main")
    .evaluate((main) => Number.parseFloat(getComputedStyle(main).paddingBottom));
  const spaceAddCovers = await add.evaluate(
    (button) => window.innerHeight - button.getBoundingClientRect().top,
  );
  expect(spaceBelowPage).toBeGreaterThanOrEqual(spaceAddCovers);
}

/** Search and Filters share a row, 8px apart (UI.md 3.3). */
async function expectSearchBesideFilters(page: Page) {
  const search = await page.getByLabel("Search").boundingBox();
  const filters = await page.getByRole("button", { name: "Filters" }).boundingBox();
  if (search === null || filters === null) throw new Error("Search or Filters is not on screen");
  expect(filters.y).toBeCloseTo(search.y, 0);
  expect(filters.x - (search.x + search.width)).toBeCloseTo(8, 0);
}

async function expectLaptopShell(page: Page) {
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await expect(nav.getByText("Transactions")).toHaveCSS("font-size", "14px");

  const add = page.getByRole("banner").getByRole("button", { name: "Add" });
  await expect(add).toHaveCSS("font-size", "14px");
  const gapToEdge = await add.evaluate(
    (button) => window.innerWidth - button.getBoundingClientRect().right,
  );
  expect(gapToEdge).toBe(24);
}

test.beforeEach(async ({ page }) => {
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
});

test("[FR-5.1] [FR-3.4] [FR-12.1] [FR-12.2] [FR-12.7] adds an expense, edits it, deletes it and undoes the delete", async ({
  page,
}, testInfo) => {
  // Both profiles sign in as the same user, so each names its own expense.
  const payee = `E2E ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/transactions");

  await test.step("the shell uses the type styles and keeps its edges clear (UI.md 4.2, 4.3)", async () => {
    if (testInfo.project.name === "phone") await expectPhoneShell(page);
    else await expectLaptopShell(page);
    await expectSearchBesideFilters(page);
  });

  await test.step("add (UI.md 2.1)", async () => {
    await page.getByRole("button", { name: /^Add( transaction)?$/ }).click();
    const add = page.getByRole("dialog", { name: "Add transaction" });
    await add.getByLabel("Amount").fill("350");
    await add.getByRole("button", { name: "Food" }).click();
    await add.getByRole("button", { name: /^More/ }).click();
    await add.getByLabel("Payee").fill(payee);
    await add.getByRole("button", { name: "Save" }).click();
    await expect(row(page, payee)).toContainText("₹350");
  });

  await test.step("a table on a wide laptop, a list on a phone (UI.md 4.8)", async () => {
    const wide = testInfo.project.name !== "phone";
    await expect(page.getByRole("table", { name: "Transactions" })).toHaveCount(wide ? 1 : 0);
  });

  await test.step("the page is light until another theme is chosen (UI.md 3.7)", async () => {
    await page.emulateMedia({ colorScheme: "dark" });
    await expectPageColours(page, "light");

    await chooseTheme(page, "Dark");
    await page.goto("/transactions");
    await expectPageColours(page, "dark");

    await chooseTheme(page, "Follow device");
    await page.goto("/transactions");
    await expectPageColours(page, "dark");
    await page.emulateMedia({ colorScheme: "light" });
    await expectPageColours(page, "light");
  });

  await test.step("edit (UI.md 2.2)", async () => {
    await row(page, payee).click();
    const edit = page.getByRole("dialog", { name: "Edit transaction" });
    await edit.getByLabel("Amount").fill("420");
    await edit.getByRole("button", { name: "Save" }).click();
    await expect(row(page, payee)).toContainText("₹420");
  });

  await test.step("delete, then Undo from the toast (UI.md 7.1)", async () => {
    await row(page, payee).click();
    const edit = page.getByRole("dialog", { name: "Edit transaction" });
    await edit.getByRole("button", { name: "Delete" }).click();
    await expect(row(page, payee)).toHaveCount(0);
    // Earlier toasts can stay in the page behind the newest, so pick this one's Undo.
    const toast = page.locator("[data-sonner-toast]", { hasText: "Moved to Trash" });
    await toast.getByRole("button", { name: "Undo" }).click();
    await expect(row(page, payee)).toContainText("₹420");
  });
});
