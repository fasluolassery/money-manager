import { expect, type Page, test } from "@playwright/test";

/** The row of the transaction with this payee in the list. */
const row = (page: Page, payee: string) => page.getByRole("button", { name: new RegExp(payee) });

/** The `background` and `text` tokens (UI.md 4.1), as the browser reports them. */
const PAGE_COLOURS = {
  dark: { background: "rgb(23, 23, 28)", text: "rgb(244, 243, 247)" },
  light: { background: "rgb(250, 249, 252)", text: "rgb(28, 26, 34)" },
} as const;

test.beforeEach(async ({ page }) => {
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
});

test("[FR-5.1] [FR-3.4] [FR-12.7] adds an expense, edits it, deletes it and undoes the delete", async ({
  page,
}, testInfo) => {
  // Both profiles sign in as the same user, so each names its own expense.
  const payee = `E2E ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/transactions");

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

  await test.step("the page follows the device's theme (UI.md 4.1)", async () => {
    for (const colorScheme of ["dark", "light"] as const) {
      await page.emulateMedia({ colorScheme });
      const body = page.locator("body");
      await expect(body).toHaveCSS("background-color", PAGE_COLOURS[colorScheme].background);
      await expect(body).toHaveCSS("color", PAGE_COLOURS[colorScheme].text);
    }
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
