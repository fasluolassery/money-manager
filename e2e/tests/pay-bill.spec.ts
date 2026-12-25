import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
});

test("[FR-7.12] [FR-3.4] pays a bill and sees the expense in the transactions", async ({
  page,
}, testInfo) => {
  // Both profiles sign in as the same user, so each names its own bill.
  const name = `Bill ${testInfo.project.name} ${Date.now()}`;

  await test.step("add the bill (UI.md 3.5)", async () => {
    await page.goto("/plan/bills");
    // The tab's own New button; an empty list also offers "New bill".
    await page.getByRole("button", { name: "New", exact: true }).click();
    const form = page.getByRole("dialog", { name: "New bill" });
    await form.getByLabel("Name").fill(name);
    await form.getByLabel("Amount").fill("999");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  });

  await test.step("pay it (UI.md 2.4)", async () => {
    await page.getByRole("link", { name: new RegExp(name) }).click();
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    const pay = page.getByRole("dialog", { name: `Pay ${name}` });
    await expect(pay.getByLabel("Amount")).toHaveValue("999");
    await pay.getByRole("button", { name: "Pay bill" }).click();
    await expect(page.getByRole("region", { name: "History" })).toContainText("Paid");
    // The check mark draws itself from nothing (UI.md 6.4); a dash of 1 is the whole line.
    const check = page
      .getByRole("listitem")
      .filter({ hasText: `${name} paid` })
      .locator("svg path");
    await expect(check.first()).toHaveAttribute("stroke-dasharray", /^1(px)? /);
  });

  await test.step("see the expense (FR-7.13)", async () => {
    await page.goto("/transactions");
    // A bill payment's note is the bill's name, and it carries the Bill badge.
    // Its row is a list item on phones and a table row on laptops (UI.md 4.8).
    const payment = page.getByRole("main").locator("li, tr").filter({ hasText: name });
    await expect(payment).toContainText("₹999");
    await expect(payment.getByText("Bill", { exact: true })).toBeVisible();
  });
});
