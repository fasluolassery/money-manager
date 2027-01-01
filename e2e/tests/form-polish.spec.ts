import { expect, type Page, test } from "@playwright/test";

async function signIn(page: Page) {
  const response = await page.request.post("/api/test/sign-in");
  expect(response.status()).toBe(204);
}

test("[FR-8.2] [FR-8.4] a refused repayment can be corrected at once, and editing a record keeps its name list closed", async ({
  page,
}) => {
  await signIn(page);
  const person = `Asha ${crypto.randomUUID().slice(0, 8)}`;
  await page.goto("/plan/lending");
  await page.getByRole("button", { name: "New", exact: true }).click();
  const form = page.getByRole("dialog", { name: "New lending record" });
  await form.getByLabel("Person").fill(person);
  await form.getByLabel("Amount").fill("2000");
  await form.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: new RegExp(person) }).click();

  await page.getByRole("button", { name: "Add repayment" }).click();
  const amount = page.getByRole("dialog", { name: "Add repayment" }).getByLabel("Amount");
  await amount.fill("5000");
  await amount.press("Enter");
  await expect(page.getByText("A repayment can't be more than the amount left.")).toBeVisible();
  await expect(amount).toBeFocused();
  await amount.fill("500");
  await amount.press("Enter");
  await expect(page.getByText("Repayment saved")).toBeVisible();

  const suggestions = page.waitForResponse(/\/lending\/people|suggest/);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await suggestions;
  const name = page.getByRole("dialog", { name: "Edit lending record" }).getByLabel("Person");
  await name.focus();
  await expect(name).toHaveAttribute("aria-expanded", "false");
});

test("[FR-12.7] the dark theme reaches the parts the browser and the toasts draw", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await page.goto("/sign-in?error=access_denied");

  const toast = page.getByText("Couldn't sign you in. Try again.");
  await expect(toast).toBeVisible();
  await expect(page.locator("[data-sonner-toaster]")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
});

test("[FR-9.8] the chosen day stays readable while the calendar shows another month", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2027-01-01T06:00:00Z"));
  await signIn(page);
  await page.goto("/transactions");
  await page.getByRole("button", { name: /^Add( transaction)?$/ }).click();
  const form = page.getByRole("dialog", { name: "Add transaction" });
  await form.getByRole("button", { name: /^More/ }).click();
  await form.getByRole("button", { name: "Pick a date" }).click();
  await page.getByRole("button", { name: "Go to the Previous Month" }).click();

  const chosen = page.getByRole("button", { name: /January 1st, 2027/ });
  await expect(chosen).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(chosen).toHaveCSS("opacity", "1");
});
