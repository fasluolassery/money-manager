import { expect, test } from "@playwright/test";

test("[FR-5.11] [FR-5.16] shows a category's full name on a small phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);

  await test.step("spend something in a category with a long name", async () => {
    await page.goto("/reports");
    await page.getByRole("button", { name: "Add transaction" }).click();
    const add = page.getByRole("dialog", { name: "Add transaction" });
    await add.getByLabel("Amount").fill("15000");
    await add.getByRole("button", { name: "Entertainment" }).click();
    await add.getByRole("button", { name: "Save" }).click();
    await expect(add).toHaveCount(0);
  });

  await test.step("its name isn't cut off (UI.md 3.4)", async () => {
    const list = page.getByRole("region", { name: "By category" });
    const name = list.getByText("Entertainment", { exact: true });
    await expect(name).toBeVisible();
    const hiddenWidth = await name.evaluate((span) => span.scrollWidth - span.clientWidth);
    expect(hiddenWidth).toBe(0);
  });
});
