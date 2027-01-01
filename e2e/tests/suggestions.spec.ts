import { expect, type Locator, type Page, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
});

/** Types most of a name used before, then picks it from the list right under the field. */
async function pickSuggestion(page: Page, field: Locator, name: string) {
  await field.pressSequentially(name.slice(0, -1));
  const option = page.getByRole("option", { name });
  await expect(option).toBeInViewport({ ratio: 1 });
  await option.click();
  await expect(field).toHaveValue(name);
}

test("[FR-4.13] [FR-3.4] suggests a payee used before and fills it with a tap", async ({
  page,
}, testInfo) => {
  // Both profiles sign in as the same user, so each names its own payee.
  const payee = `Shop ${testInfo.project.name} ${Date.now()}`;
  const form = page.getByRole("dialog", { name: "Add transaction" });
  const openForm = async () => {
    await page.getByRole("button", { name: /^Add( transaction)?$/ }).click();
    await form.getByRole("button", { name: /^More/ }).click();
  };
  await page.goto("/transactions");

  await openForm();
  await form.getByLabel("Amount").fill("50");
  await form.getByRole("button", { name: "Food" }).click();
  await form.getByLabel("Payee").fill(payee);
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toHaveCount(0);

  await openForm();
  await pickSuggestion(page, form.getByLabel("Payee"), payee);
});

test("[FR-8.2] [FR-3.4] suggests a person used before and fills it with a tap", async ({
  page,
}, testInfo) => {
  const person = `Person ${testInfo.project.name} ${Date.now()}`;
  const form = page.getByRole("dialog", { name: "New lending record" });
  const openForm = () => page.getByRole("button", { name: "New", exact: true }).click();
  await page.goto("/plan/lending");

  await openForm();
  await form.getByLabel("Person").fill(person);
  await form.getByLabel("Amount").fill("100");
  await form.getByRole("button", { name: "Save" }).click();
  await expect(form).toHaveCount(0);

  await openForm();
  await pickSuggestion(page, form.getByLabel("Person"), person);
});
