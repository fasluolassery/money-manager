import { expect, type Page, test } from "@playwright/test";
import { addExpense, openAdd, openCategories } from "./add-expense.js";

async function openApp(page: Page, width: number, height: number, path = "/") {
  await page.setViewportSize({ width, height });
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
  await page.goto(path);
}

test("[FR-4.9] three taps add an expense, and Undo takes it back", async ({ page }) => {
  await openApp(page, 390, 844, "/transactions");
  const add = await openAdd(page);
  for (const key of ["2", "5", "0"]) await add.getByRole("button", { name: key }).click();
  await expect(add.getByLabel("How much?")).toHaveValue("250");
  await add.getByRole("button", { name: "Next" }).click();
  await add.getByRole("button", { name: "Food", exact: true }).click();
  await expect(add).toBeHidden();
  const message = page.locator("[data-sonner-toast]", { hasText: "Food, ₹250 saved" });
  await message.getByRole("button", { name: "Undo" }).click();
  await expect(message).toBeHidden();
});

test("[FR-3.2] [FR-4.9] the keypad and Next can be reached on a phone held sideways", async ({
  page,
}) => {
  await openApp(page, 740, 360);
  const add = await openAdd(page);
  for (const key of ["1", "2", "0"]) await add.getByRole("button", { name: key }).click();
  const next = add.getByRole("button", { name: "Next" });
  await next.scrollIntoViewIfNeeded();
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await expect(add.getByRole("button", { name: "Change amount, ₹120" })).toBeVisible();
});

test("[FR-4.10] the largest amount isn't cut off on a small phone with large text", async ({
  page,
}) => {
  await openApp(page, 320, 640);
  const add = await openAdd(page);
  const amount = add.getByLabel("How much?");
  await amount.fill("9999999.99");
  for (const size of ["100%", "200%"]) {
    await page.evaluate((value) => {
      document.documentElement.style.fontSize = value;
    }, size);
    const hidden = () => amount.evaluate((field) => field.scrollWidth - field.clientWidth);
    await expect.poll(hidden, { message: size }).toBeLessThanOrEqual(0);
    const box = await amount.boundingBox();
    expect((box?.x ?? 999) + (box?.width ?? 999)).toBeLessThanOrEqual(320);
  }
  await page.evaluate(() => document.documentElement.removeAttribute("style"));
  await add.getByRole("button", { name: "Next" }).click();
  const shown = add.getByRole("button", { name: "Change amount, ₹99,99,999.99" });
  const box = await shown.boundingBox();
  // Inside its card: 16px at the page's edge and 16px in the card.
  expect(box?.x).toBeGreaterThanOrEqual(32);
  expect((box?.x ?? 999) + (box?.width ?? 999)).toBeLessThanOrEqual(288);
});

test("[FR-4.7] the amount is typed in the middle of the page", async ({ page }) => {
  await openApp(page, 390, 844);
  const add = await openAdd(page);
  await add.getByLabel("How much?").fill("12");
  const box = await add.getByLabel("How much?").boundingBox();
  // The field is only as wide as its digits, so the ₹ sign is right beside them.
  expect(box?.width).toBeLessThan(120);
  // The ₹ sign before it pushes the digits a little to the right.
  const middle = (box?.x ?? 0) + (box?.width ?? 0) / 2;
  expect(Math.abs(middle - 195)).toBeLessThan(40);
});

test("[FR-4.8] the last of 24 categories can be tapped", async ({ page }) => {
  const names = Array.from({ length: 24 }, (_, i) => `Category number ${i + 1} with a long name`);
  await page.route("**/api/v1/categories", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    const [first] = body.data.filter((one: { type: string }) => one.type === "expense");
    body.data = names.map((name, i) => ({ ...first, name, id: i === 23 ? first.id : `${i}` }));
    await route.fulfill({ response, json: body });
  });
  await openApp(page, 360, 640);
  const add = await openCategories(page, "40");
  const last = add.getByRole("button", { name: "Category number 24 with a long name" });
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
  await last.click();
  await expect(add).toBeHidden();
});

test("[FR-3.4] [FR-4.9] a laptop has the amount and the categories in one window", async ({
  page,
}) => {
  await openApp(page, 1280, 800);
  const add = await openAdd(page);
  await expect(add.getByRole("button", { name: "Next" })).toHaveCount(0);
  await expect(add.getByRole("button", { name: "Food", exact: true })).toBeInViewport();
  await page.keyboard.type("99");
  await add.getByRole("button", { name: "Food", exact: true }).click();
  await expect(page.getByText("Food, ₹99 saved")).toBeVisible();
});

test("[FR-4.9] adding takes under 5 seconds", async ({ page }) => {
  await openApp(page, 390, 844);
  const start = Date.now();
  await addExpense(page, { amount: "75" });
  await expect(page.getByText("Food, ₹75 saved")).toBeVisible();
  expect(Date.now() - start).toBeLessThan(5000);
});
