import { expect, test } from "@playwright/test";

test("[FR-2.3] [FR-3.1] the service worker opens the app but leaves Google's answer to the server", async ({
  page,
}) => {
  await page.goto("/sign-in");
  await page.evaluate(() => navigator.serviceWorker.ready);

  const app = await page.goto("/sign-in");
  expect(app?.fromServiceWorker()).toBe(true);

  // The server refuses an answer to a sign-in it didn't start; the app's own page wouldn't.
  await page.goto("/api/auth/callback/google");
  await expect(page.getByText("Couldn't sign you in. Try again.")).toBeVisible();
});
