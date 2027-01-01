import { expect, test } from "@playwright/test";

test("[FR-8.2] [FR-3.4] a calendar day can be clicked inside a form", async ({ page }) => {
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
  await page.goto("/plan/lending");
  const form = page.getByRole("dialog", { name: "New lending record" });

  await page.getByRole("button", { name: "New", exact: true }).click();
  await form.getByRole("button", { name: "Optional" }).click();
  await page.getByRole("button", { name: /^Today, / }).click();

  await expect(form.getByRole("button", { name: "Clear" })).toBeVisible();
});
