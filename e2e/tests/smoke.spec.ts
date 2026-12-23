import { expect, test } from "@playwright/test";

test("[FR-3.4] signs in through the test route and sees the Home screen", async ({ page }) => {
  // The page's request context shares its cookies, so the browser is signed in after this.
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);

  await page.goto("/");

  await expect(page.getByText("Let's track your first expense")).toBeVisible();
});
