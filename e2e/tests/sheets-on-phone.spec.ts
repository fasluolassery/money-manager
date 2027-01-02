import { expect, type Locator, type Page, test } from "@playwright/test";
import { addExpense, openCategories } from "./add-expense.js";

const KEYBOARD = 320;

declare global {
  interface Window {
    setKeyboard(height: number): void;
    /** What Android's back button does to the sheet, dialog or popup on top. */
    pressAndroidBack(): void;
  }
}

/** A phone keyboard covers the page without resizing it: only `visualViewport` gets shorter. */
async function simulateKeyboard(page: Page) {
  await page.addInitScript(() => {
    let keyboard = 0;
    const real = Object.getOwnPropertyDescriptor(VisualViewport.prototype, "height");
    Object.defineProperty(VisualViewport.prototype, "height", {
      get(this: VisualViewport) {
        return real?.get?.call(this) - keyboard;
      },
    });
    window.setKeyboard = (height) => {
      keyboard = height;
      window.visualViewport?.dispatchEvent(new Event("resize"));
    };
  });
}

/** Moves the keyboard as phones do: in steps, e.g. the keys first and then the suggestion bar. */
async function moveKeyboard(page: Page, heights: number[]) {
  for (const height of heights) {
    await page.evaluate((value) => window.setKeyboard(value), height);
  }
}

async function openApp(page: Page, path = "/") {
  await page.setViewportSize({ width: 412, height: 839 });
  const response = await page.request.post("/api/test/sign-in");
  expect(response.status()).toBe(204);
  await page.goto(path);
}

/** A form with fields that open the phone's keyboard, and with Delete. */
async function openEdit(page: Page) {
  await openApp(page, "/transactions");
  const payee = `Edit ${crypto.randomUUID().slice(0, 8)}`;
  await addExpense(page, { amount: "25", payee });
  await page.getByRole("button", { name: new RegExp(payee) }).click();
  return page.getByRole("dialog", { name: "Edit transaction" });
}

/** How far the control's lower edge is above `bottom`, in px; negative when it is below it. */
async function gapAbove(control: Locator, bottom: number) {
  const box = await control.boundingBox();
  return box === null ? Number.NaN : Math.round(bottom - box.y - box.height);
}

test("[FR-4.9] the form stays above the keyboard, with Save always in sight", async ({ page }) => {
  await simulateKeyboard(page);
  const sheet = await openEdit(page);
  await sheet.getByLabel("Note").fill("Tea");
  const save = sheet.getByRole("button", { name: "Save changes" });
  const keyboardTop = 839 - KEYBOARD;

  await moveKeyboard(page, [160, KEYBOARD]);
  await expect.poll(() => gapAbove(sheet, keyboardTop)).toBe(0);
  await expect.poll(() => gapAbove(save, keyboardTop)).toBeGreaterThanOrEqual(0);

  await moveKeyboard(page, [160, 0]);
  await expect.poll(() => gapAbove(sheet, 839)).toBe(0);

  await expect.poll(() => gapAbove(save, 839)).toBeGreaterThanOrEqual(0);
  const note = sheet.getByLabel("Note");
  await note.click();
  await moveKeyboard(page, [110, 220, KEYBOARD, KEYBOARD + 70]);
  await expect.poll(() => gapAbove(sheet, keyboardTop - 70)).toBe(0);
  const saveTop = async () => (await save.boundingBox())?.y ?? 0;
  await expect.poll(async () => gapAbove(note, await saveTop())).toBeGreaterThanOrEqual(0);

  await save.click();
  await expect(page.getByText("Expense updated")).toBeVisible();
  await expect(sheet).toBeHidden();
});

test("[FR-5.1] swiping a row with a finger deletes it, and Undo brings it back", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    baseURL,
    hasTouch: true,
    viewport: { width: 412, height: 839 },
  });
  const page = await context.newPage();
  await openApp(page, "/transactions");
  const payee = `Swipe ${crypto.randomUUID().slice(0, 8)}`;
  await addExpense(page, { amount: "25", payee });
  const row = page.getByRole("button", { name: new RegExp(payee) });
  await expect(row).toBeVisible();
  const finger = await context.newCDPSession(page);
  const swipe = async (distance: number) => {
    const box = await row.boundingBox();
    if (box === null) throw new Error("The row is not on screen");
    const y = box.y + box.height / 2;
    const at = (x: number) => ({ touchPoints: [{ x, y }] });
    await finger.send("Input.dispatchTouchEvent", { type: "touchStart", ...at(350) });
    for (let moved = 20; moved <= distance; moved += 20) {
      await finger.send("Input.dispatchTouchEvent", { type: "touchMove", ...at(350 - moved) });
    }
    await finger.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };

  await swipe(100);
  await expect(row).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(async () => (await row.boundingBox())?.x).toBe(16);

  await swipe(240);
  await expect(row).toHaveCount(0);
  const toast = page.locator("[data-sonner-toast]", { hasText: "Moved to Trash" });
  await toast.getByRole("button", { name: "Undo" }).click();
  await expect(row).toBeVisible();
  await context.close();
});

/** Every form, and how to reach it on a phone. */
const FORMS: {
  path: string;
  open: string | RegExp;
  title: string;
  main: string;
  out?: string;
}[] = [
  { path: "/plan/bills", open: "New", title: "New bill", main: "Save" },
  { path: "/plan/goals", open: "New", title: "New goal", main: "Save" },
  { path: "/plan/lending", open: "New", title: "New lending record", main: "Save" },
  { path: "/settings", open: /^Opening balance/, title: "Opening balance", main: "Save" },
  { path: "/settings/categories", open: "Add category", title: "New category", main: "Save" },
  {
    path: "/settings/categories",
    open: "Edit Health",
    title: "Edit category",
    main: "Delete category",
  },
  {
    path: "/transactions",
    open: "Search or filter",
    title: "Search and filter",
    main: "Show expenses",
  },
  { path: "/", open: "Add expense", title: "Add transaction", main: "Next", out: "Close" },
];

test("[FR-3.2] every form fills a phone's screen, with its actions at the bottom", async ({
  page,
}) => {
  const height = 839;
  await page.setViewportSize({ width: 390, height });
  await page.request.post("/api/test/sign-in");
  for (const { path, open, title, main, out = "Back" } of FORMS) {
    await page.goto(path);
    const name = typeof open === "string" ? { name: open, exact: true } : { name: open };
    await page.getByRole("button", name).first().click();
    const form = page.getByRole("dialog", { name: title });
    const action = form.getByRole("button", { name: main, exact: true });
    await expect(action).toBeInViewport({ ratio: 1 });
    await expect.poll(() => gapAbove(action, height), { message: title }).toBe(16);
    // It slides up as it opens, so measure until it has settled.
    await expect
      .poll(async () => Object.values((await form.boundingBox()) ?? {}).map(Math.round), {
        message: title,
      })
      .toEqual([0, 0, 390, height]);
    await form.getByRole("button", { name: out }).click();
    await expect(form).toBeHidden();
  }
});

test("[FR-5.1] Save works on a short screen with the keyboard open", async ({ page }) => {
  const form = await openEdit(page);
  await page.setViewportSize({ width: 390, height: 420 });
  await form.getByLabel("Amount").fill("26");
  const save = form.getByRole("button", { name: "Save" });
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(page.getByText("Expense updated")).toBeVisible();
  await expect(form).toBeHidden();
});

test("[FR-5.1] Save says what is missing until it can save", async ({ page }) => {
  const sheet = await openEdit(page);
  await sheet.getByLabel("Amount").fill("");
  await expect(sheet.getByText("Enter an amount to save")).toBeVisible();
  await sheet.getByLabel("Amount").fill("26");
  await expect(sheet.getByRole("button", { name: "Save changes" })).toBeEnabled();
});

test("[FR-12.7] going back closes what is open on top, and only that", async ({ page }) => {
  await openApp(page);
  await page.getByRole("link", { name: "History" }).first().click();
  await expect(page).toHaveURL(/\/transactions$/);
  const sheet = await openCategories(page, "25");
  await sheet.getByRole("button", { name: "Pick a date" }).click();
  const calendar = page.getByRole("grid");
  await expect(calendar).toBeVisible();

  const back = () => page.evaluate(() => window.history.back());
  await back();
  await expect(calendar).toBeHidden();
  await expect(sheet.getByRole("button", { name: "Change amount, ₹25" })).toBeVisible();
  await back();
  await expect(sheet.getByLabel("How much?")).toHaveValue("25");
  await back();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/transactions$/);
  await back();
  await expect(page).toHaveURL(/\/$/);
});

test("[FR-12.7] Android's back button closes the form on the first page opened", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Real = (window as unknown as { CloseWatcher: { new (): Watcher } }).CloseWatcher;
    interface Watcher {
      requestClose(): void;
      destroy(): void;
    }
    const made: Watcher[] = [];
    Object.assign(window, {
      CloseWatcher: class extends Real {
        constructor() {
          super();
          made.push(this);
        }
        override destroy() {
          made.splice(made.indexOf(this), 1);
          super.destroy();
        }
      },
    });
    window.pressAndroidBack = () => made.at(-1)?.requestClose();
  });
  await openApp(page);
  const sheet = await openCategories(page, "25");
  await page.evaluate(() => window.pressAndroidBack());
  await expect(sheet.getByLabel("How much?")).toHaveValue("25");
  await page.evaluate(() => window.pressAndroidBack());
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Add expense" })).toBeFocused();
});

test("[FR-4.9] the Add form opens at its full size, without a placeholder first", async ({
  page,
}) => {
  await page.request.post("/api/test/sign-in");
  const formLoaded = page.waitForResponse(/\/assets\/AddFlow-.*\.js$/);
  await page.goto("/");
  await (await formLoaded).finished();
  const add = page.getByRole("button", { name: "Add expense" });
  await expect(add).toBeVisible();
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (document.querySelector("[role=dialog] [aria-label=Loading]")) document.title = "flashed";
    }).observe(document.body, { childList: true, subtree: true });
  });
  await add.click();
  await expect(page.getByRole("dialog").getByLabel("How much?")).toBeFocused();
  await expect(page).not.toHaveTitle("flashed");
});
