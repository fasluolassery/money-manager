import { expect, type Page, test } from "@playwright/test";
import { addExpense } from "./add-expense.js";

async function openExpense(page: Page, payee: string) {
  await page.goto(`/transactions?q=${encodeURIComponent(payee)}`);
  await page.getByRole("button", { name: new RegExp(payee) }).click();
  return page.getByRole("dialog", { name: "Edit transaction" });
}

test("[FR-9.10] the message about a change on another device works while the form is open", async ({
  page,
  context,
  isMobile,
}) => {
  const response = await page.request.post("/api/test/sign-in");
  expect(response.status()).toBe(204);
  const payee = `Cafe ${crypto.randomUUID().slice(0, 8)}`;
  await page.goto("/transactions");
  await addExpense(page, { amount: "10", payee });
  await expect(page.getByText(`${payee}, ₹10 saved`)).toBeVisible();

  const form = await openExpense(page, payee);
  const otherDevice = await context.newPage();
  const otherForm = await openExpense(otherDevice, payee);
  await otherForm.getByLabel("Amount").fill("20");
  await otherForm.getByRole("button", { name: "Save" }).click();
  await expect(otherDevice.getByText("Expense updated")).toBeVisible();
  await otherDevice.close();

  const message = page.getByText("This was changed on another device.");
  await form.getByLabel("Amount").fill("30");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(message).toBeVisible();
  await page.getByRole("button", { name: "Close toast" }).click();
  await expect(message).toBeHidden();
  await expect(form.getByLabel("Amount")).toHaveValue("30");

  await form.getByRole("button", { name: "Save" }).click();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(form).toBeHidden();
  await expect(page.getByRole("button", { name: new RegExp(`${payee}.*₹20`) })).toBeVisible();

  const reopened = await openExpense(page, payee);
  await expect(reopened).toBeVisible();
  if (isMobile) await reopened.getByRole("button", { name: "Back" }).click();
  // A window notices presses outside it a moment after it appears, later than a fast test presses.
  await expect(async () => {
    if (!isMobile) await page.mouse.click(5, 5);
    await expect(reopened).toBeHidden({ timeout: 1000 });
  }).toPass({ timeout: 5000 });
});
