import { expect, type Locator, type Page, test } from "@playwright/test";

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

async function openAdd(page: Page, path = "/") {
  await page.setViewportSize({ width: 412, height: 839 });
  const response = await page.request.post("/api/test/sign-in");
  expect(response.status()).toBe(204);
  await page.goto(path);
  await page.getByRole("button", { name: "Add transaction" }).click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await expect(sheet.getByLabel("Amount")).toBeFocused();
  return sheet;
}

/** How far the control's lower edge is above `bottom`, in px; negative when it is below it. */
async function gapAbove(control: Locator, bottom: number) {
  const box = await control.boundingBox();
  return box === null ? Number.NaN : Math.round(bottom - box.y - box.height);
}

test("[FR-4.9] the form stays above the keyboard, with Save always in sight", async ({ page }) => {
  await simulateKeyboard(page);
  const sheet = await openAdd(page);
  const save = sheet.getByRole("button", { name: "Save" });
  const keyboardTop = 839 - KEYBOARD;

  await moveKeyboard(page, [160, KEYBOARD]);
  await expect.poll(() => gapAbove(sheet, keyboardTop)).toBe(0);
  await expect.poll(() => gapAbove(save, keyboardTop)).toBeGreaterThanOrEqual(0);

  await sheet.getByLabel("Amount").fill("25");
  await sheet.getByRole("button", { name: "Food" }).click();
  await moveKeyboard(page, [160, 0]);
  await expect.poll(() => gapAbove(sheet, 839)).toBe(0);

  await sheet.getByRole("button", { name: /^More/ }).click();
  await expect.poll(() => gapAbove(save, 839)).toBeGreaterThanOrEqual(0);
  const note = sheet.getByLabel("Note");
  await note.click();
  await moveKeyboard(page, [110, 220, KEYBOARD, KEYBOARD + 70]);
  await expect.poll(() => gapAbove(sheet, keyboardTop - 70)).toBe(0);
  const saveTop = async () => (await save.boundingBox())?.y ?? 0;
  await expect.poll(async () => gapAbove(note, await saveTop())).toBeGreaterThanOrEqual(0);

  await save.click();
  await expect(page.getByText("Expense saved")).toBeVisible();
  await expect(sheet).toBeHidden();
});

/** Every form, and how to reach it on a phone. */
const FORMS = [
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
  { path: "/", open: "Add transaction", title: "Add transaction", main: "Save" },
];

test("[FR-3.2] every form fills a phone's screen, with its actions at the bottom", async ({
  page,
}) => {
  const height = 839;
  await page.setViewportSize({ width: 390, height });
  await page.request.post("/api/test/sign-in");
  for (const { path, open, title, main } of FORMS) {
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
    await form.getByRole("button", { name: "Back" }).click();
    await expect(form).toBeHidden();
  }
});

test("[FR-4.9] Save works on a short screen with the keyboard open", async ({ page }) => {
  const form = await openAdd(page);
  await page.setViewportSize({ width: 390, height: 420 });
  await form.getByLabel("Amount").fill("25");
  await form.getByRole("button", { name: "Food" }).click();
  const save = form.getByRole("button", { name: "Save" });
  await expect(save).toBeInViewport({ ratio: 1 });
  await save.click();
  await expect(page.getByText("Expense saved")).toBeVisible();
  await expect(form).toBeHidden();
});

test("[FR-4.9] Save says what is missing until it can save", async ({ page }) => {
  const sheet = await openAdd(page);
  await expect(sheet.getByText("Enter an amount and pick a category")).toBeVisible();
  await sheet.getByLabel("Amount").fill("25");
  await expect(sheet.getByText("Pick a category to save")).toBeVisible();
  await sheet.getByRole("button", { name: "Food" }).click();
  await expect(sheet.getByText("Pick a category to save")).toBeHidden();
  await expect(sheet.getByRole("button", { name: "Save" })).toBeEnabled();
});

test("[FR-12.7] going back closes what is open on top, and only that", async ({ page }) => {
  await page.request.post("/api/test/sign-in");
  await page.goto("/");
  await page.getByRole("link", { name: "Transactions" }).first().click();
  await expect(page).toHaveURL(/\/transactions$/);
  await page.getByRole("button", { name: /^Add( transaction)?$/ }).click();
  const sheet = page.getByRole("dialog", { name: "Add transaction" });
  await sheet.getByLabel("Amount").fill("25");
  await sheet.getByRole("button", { name: /^More/ }).click();
  await sheet.getByRole("button", { name: "Pick a date" }).click();
  const calendar = page.getByRole("grid");
  await expect(calendar).toBeVisible();

  const back = () => page.evaluate(() => window.history.back());
  await back();
  await expect(calendar).toBeHidden();
  await expect(sheet.getByLabel("Amount")).toHaveValue("25");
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
    const Real = (window as unknown as { CloseWatcher: { new (): { requestClose(): void } } })
      .CloseWatcher;
    const made: { requestClose(): void }[] = [];
    Object.assign(window, {
      CloseWatcher: class extends Real {
        constructor() {
          super();
          made.push(this);
        }
      },
    });
    window.pressAndroidBack = () => made.at(-1)?.requestClose();
  });
  const sheet = await openAdd(page);
  await page.evaluate(() => window.pressAndroidBack());
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("button", { name: "Add transaction" })).toBeFocused();
});

test("[FR-4.9] the Add form opens at its full size, without a placeholder first", async ({
  page,
}) => {
  await page.request.post("/api/test/sign-in");
  const formLoaded = page.waitForResponse(/\/assets\/AddTransactionForm-.*\.js$/);
  await page.goto("/");
  await (await formLoaded).finished();
  const add = page.getByRole("button", { name: /^Add( transaction)?$/ });
  await expect(add).toBeVisible();
  await page.evaluate(() => {
    new MutationObserver(() => {
      if (document.querySelector("[role=dialog] [aria-label=Loading]")) document.title = "flashed";
    }).observe(document.body, { childList: true, subtree: true });
  });
  await add.click();
  await expect(page.getByRole("dialog").getByLabel("Amount")).toBeFocused();
  await expect(page).not.toHaveTitle("flashed");
});
