import { appendFile, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, type Page, test } from "@playwright/test";

async function openApp(page: Page, path: string) {
  const response = await page.request.post("/api/test/sign-in");
  expect(response.status()).toBe(204);
  await page.goto(path);
}

test("[FR-12.7] a focused field has one line around it, with no gap", async ({ page }) => {
  await openApp(page, "/");
  await page.getByRole("button", { name: /^Add( transaction)?$/ }).click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await sheet.getByRole("button", { name: /^More/ }).click();
  for (const label of ["Amount", "Note"]) {
    const field = sheet.getByLabel(label);
    await field.focus();
    const look = () =>
      field.evaluate((element) => {
        const { borderTopColor, boxShadow } = getComputedStyle(element);
        const rings = boxShadow.match(/rgba?\([^)]*\) 0px 0px 0px [1-9]\d*px/g) ?? [];
        return { line: borderTopColor, rings };
      });
    const primary = "rgb(124, 58, 237)";
    await expect.poll(look).toEqual({ line: primary, rings: [`${primary} 0px 0px 0px 1px`] });
    await field.evaluate((element) => element.setAttribute("aria-invalid", "true"));
    await expect.poll(async () => (await look()).line).not.toBe(primary);
    const refused = await look();
    expect(refused.rings).toEqual([`${refused.line} 0px 0px 0px 1px`]);
  }
});

test("[FR-4.14] messages show at the top, clear of the Add button", async ({ page, isMobile }) => {
  await openApp(page, "/");
  const add = page.getByRole("button", { name: /^Add( transaction)?$/ });
  await add.click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await sheet.getByLabel("Amount").fill("25");
  await sheet.getByRole("button", { name: "Food" }).click();
  await sheet.getByRole("button", { name: "Save" }).click();
  const message = page.locator("[data-sonner-toast]").filter({ hasText: "Expense saved" });
  await expect(message).toBeVisible();
  await expect(sheet).toBeHidden();

  const top = async () => Math.round((await message.boundingBox())?.y ?? Number.NaN);
  await expect.poll(top).toBe(isMobile ? 16 : 64);
  const box = await message.boundingBox();
  const screen = page.viewportSize();
  if (box === null || screen === null) throw new Error("The message has no place on the screen.");
  if (isMobile) expect(box.x).toBeCloseTo(screen.width - box.x - box.width, 0);
  else expect(Math.round(screen.width - box.x - box.width)).toBe(24);
  await add.click({ trial: true });
});

test("[FR-3.1] coming back to the app finds a new version, and Reload opens it", async ({
  page,
}) => {
  const workerPath = fileURLToPath(new URL("../../apps/web/dist/sw.js", import.meta.url));
  const worker = await readFile(workerPath, "utf8");
  const comeBack = () => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  const message = page.getByText("A new version is ready.");
  try {
    await openApp(page, "/");
    for (const visit of ["first", "later"]) {
      await page.evaluate(() => navigator.serviceWorker.ready);
      await comeBack();
      await expect(message).toBeHidden();

      await appendFile(workerPath, `\n// new version, ${visit} visit`);
      await comeBack();
      await expect(message).toBeVisible();
      const reloaded = page.waitForEvent("load");
      await page.getByRole("button", { name: "Reload" }).click();
      await reloaded;
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(message).toBeHidden();
    }
  } finally {
    await writeFile(workerPath, worker);
  }
});
