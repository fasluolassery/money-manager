import { expect, type Page, test } from "@playwright/test";

/** The row of the transaction with this payee in the list. */
const row = (page: Page, payee: string) => page.getByRole("button", { name: new RegExp(payee) });

test.beforeEach(async ({ page }) => {
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
});

test("[FR-5.1] [FR-3.4] adds an expense, edits it, deletes it and undoes the delete", async ({
  page,
}, testInfo) => {
  // Both profiles sign in as the same user, so each names its own expense.
  const payee = `E2E ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/transactions");

  // Add (UI.md 2.1).
  await page.getByRole("button", { name: /^Add( transaction)?$/ }).click();
  const add = page.getByRole("dialog", { name: "Add transaction" });
  await add.getByLabel("Amount").fill("350");
  await add.getByRole("button", { name: "Food" }).click();
  await add.getByRole("button", { name: /^More/ }).click();
  await add.getByLabel("Payee").fill(payee);
  await add.getByRole("button", { name: "Save" }).click();
  await expect(row(page, payee)).toContainText("₹350");

  // Edit (UI.md 2.2).
  await row(page, payee).click();
  const edit = page.getByRole("dialog", { name: "Edit transaction" });
  await edit.getByLabel("Amount").fill("420");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(row(page, payee)).toContainText("₹420");

  // Delete, then Undo from the toast (UI.md 7.1).
  await row(page, payee).click();
  await page
    .getByRole("dialog", { name: "Edit transaction" })
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(row(page, payee)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(row(page, payee)).toContainText("₹420");
});
