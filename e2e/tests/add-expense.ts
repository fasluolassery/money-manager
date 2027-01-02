import { expect, type Page } from "@playwright/test";

/** Opens the Add page on a phone, or its window on a laptop. */
export async function openAdd(page: Page) {
  await page.getByRole("button", { name: "Add expense" }).click();
  const add = page.getByRole("dialog", { name: "Add transaction" });
  await expect(add.getByLabel("How much?")).toBeFocused();
  return add;
}

/** Types the amount, and on a phone goes on to the categories. */
export async function openCategories(page: Page, amount: string) {
  const add = await openAdd(page);
  await add.getByLabel("How much?").fill(amount);
  const width = page.viewportSize()?.width ?? 0;
  if (width < 768) await add.getByRole("button", { name: "Next" }).click();
  return add;
}

/** Adds an expense the way a person does; choosing the category saves it. */
export async function addExpense(
  page: Page,
  { amount, category = "Food", payee }: { amount: string; category?: string; payee?: string },
) {
  const add = await openCategories(page, amount);
  if (payee !== undefined) {
    await add.getByRole("button", { name: "Paid to or note" }).click();
    await add.getByLabel("Paid to").fill(payee);
  }
  await add.getByRole("button", { name: category, exact: true }).click();
  await expect(add).toBeHidden();
}
