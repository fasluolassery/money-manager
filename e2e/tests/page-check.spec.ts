import { expect, type Page, test } from "@playwright/test";

const SMALL_PHONE = { width: 360, height: 640 };
const MIN_TARGET = 44;
const PAGES = [
  "/",
  "/transactions",
  "/transactions/trash",
  "/reports",
  "/plan/bills",
  "/plan/goals",
  "/plan/lending",
  "/settings",
  "/settings/categories",
];

async function signIn(page: Page) {
  const response = await page.request.post("/api/test/sign-in");
  expect(response.status()).toBe(204);
}

/** Opens each page and waits until its heading shows. */
async function visit(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
}

/** "ring" when the focused control, if any, shows our focus ring; otherwise the control's name. */
function focusRing(page: Page) {
  return page.evaluate(() => {
    const control = document.activeElement;
    if (control === null || control === document.body) return "ring";
    const probe = document.createElement("i");
    probe.style.color = "var(--primary)";
    // Beside the control, because the dark part has its own violet.
    control.after(probe);
    const primary = getComputedStyle(probe).color;
    probe.remove();
    const own = getComputedStyle(control);
    const drawn = [own.boxShadow, getComputedStyle(control, "::after").boxShadow];
    if (own.outlineStyle === "solid") drawn.push(own.outlineColor);
    const shown = drawn.some((style) => style.includes(primary));
    return shown ? "ring" : control.textContent || control.getAttribute("aria-label");
  });
}

test("[FR-3.4] a form taller than a small phone scrolls to every field", async ({ page }) => {
  await page.setViewportSize(SMALL_PHONE);
  await signIn(page);
  await visit(page, "/plan/bills");
  await page.getByRole("button", { name: "New", exact: true }).click();
  const form = page.getByRole("dialog", { name: "New bill" });
  await expect(form.getByRole("heading", { name: "New bill" })).toBeInViewport({ ratio: 1 });
  for (const field of [form.getByRole("button", { name: "Save" }), form.getByLabel("Name")]) {
    await field.scrollIntoViewIfNeeded();
    await expect(field).toBeInViewport({ ratio: 1 });
  }
});

test("[FR-3.4] on a short laptop window a form scrolls under its title", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 });
  await signIn(page);
  await visit(page, "/plan/bills");
  await page.getByRole("button", { name: "New", exact: true }).click();
  const form = page.getByRole("dialog", { name: "New bill" });
  await form.getByRole("button", { name: "Save" }).scrollIntoViewIfNeeded();
  for (const part of [
    form.getByRole("button", { name: "Save" }),
    form.getByRole("heading", { name: "New bill" }),
    form.getByRole("button", { name: "Close" }),
  ]) {
    await expect(part).toBeInViewport({ ratio: 1 });
  }
});

test("[FR-3.4] closing a form returns focus to what opened it", async ({ page }) => {
  await signIn(page);
  await visit(page, "/settings");
  for (const name of [/^Theme/, "Delete account"]) {
    const opener = page.getByRole("main").getByRole("button", { name });
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.locator("[role=dialog], [role=alertdialog]");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    // Focus returns while the sheet still slides away; it must also stay there once the sheet is gone.
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
});

test("[FR-3.4] today is readable when it is the chosen day", async ({ page }) => {
  await signIn(page);
  await visit(page, "/plan/bills");
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page.getByRole("button", { name: "Pick a date" }).click();
  const colours = await page.getByRole("button", { name: /^Today, .*selected/ }).evaluate((day) => {
    const primary = getComputedStyle(document.documentElement).getPropertyValue("--primary");
    const probe = document.createElement("i");
    probe.style.color = primary;
    document.body.append(probe);
    return [getComputedStyle(day).backgroundColor, getComputedStyle(probe).color];
  });
  expect(colours[0]).toBe(colours[1]);
});

test("[FR-3.4] every page has one heading, large tap areas, and room for big text", async ({
  page,
}) => {
  await signIn(page);
  for (const path of PAGES) {
    await test.step(path, async () => {
      await visit(page, path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      const small = await page.evaluate((min) => {
        const visible = [...document.querySelectorAll("a[href], button, input")].filter(
          (el) => el.getBoundingClientRect().height > 1,
        );
        return visible
          .filter((el) => {
            const box = el.getBoundingClientRect();
            const area = getComputedStyle(el, "::after");
            const extended = area.content !== "none" && area.position === "absolute";
            const height = extended ? Number.parseFloat(area.height) : box.height;
            const width = extended ? Number.parseFloat(area.width) : box.width;
            return Math.max(height, box.height) < min || Math.max(width, box.width) < min;
          })
          .map((el) => el.textContent || el.getAttribute("aria-label"));
      }, MIN_TARGET);
      expect(small).toEqual([]);
      await page.addStyleTag({ content: "html { font-size: 200% }" });
      const sideways = await page.evaluate(() => {
        const main = document.querySelector("main");
        const controls = [
          ...document.querySelectorAll("nav a, section[aria-label=Actions] button"),
        ];
        const cutOff = controls.filter((el) => el.getBoundingClientRect().right > innerWidth + 1);
        return {
          main: (main?.scrollWidth ?? 0) - (main?.clientWidth ?? 0),
          cutOff: cutOff.length,
        };
      });
      expect(sideways).toEqual({ main: 0, cutOff: 0 });
    });
  }
});

test("[FR-3.4] [FR-12.6] every main page starts its title at the same height", async ({ page }) => {
  await signIn(page);
  const tops: number[] = [];
  for (const path of ["/transactions", "/reports", "/plan/bills", "/plan/lending", "/settings"]) {
    await visit(page, path);
    // Wait out the page's fade, which also moves it.
    await page.waitForTimeout(400);
    const box = await page.getByRole("heading", { level: 1 }).boundingBox();
    tops.push(Math.round(box?.y ?? -1));
  }
  expect(new Set(tops).size, `title heights: ${tops.join(", ")}`).toBe(1);
});

test("[FR-12.1] Settings sits at the bottom of the sidebar, and Home's buttons fit a small phone", async ({
  page,
}) => {
  await signIn(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await visit(page, "/settings");
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  const settings = await nav.getByRole("link", { name: "Settings" }).boundingBox();
  expect((settings?.y ?? 0) + (settings?.height ?? 0)).toBeGreaterThan(690);

  await page.setViewportSize({ width: 320, height: 640 });
  await visit(page, "/");
  for (const name of ["History", "Reports", "Plan", "Settings"]) {
    await expect(nav.getByRole("link", { name })).toBeInViewport({ ratio: 1 });
  }
  await expect(page.getByRole("button", { name: "Add expense" })).toBeInViewport({ ratio: 1 });
});

test("[FR-12.1] on a phone, Back retraces my steps, and Plan's tabs aren't steps", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page);
  await visit(page, "/");
  await page.getByRole("link", { name: "Plan" }).click();
  await page.getByRole("tab", { name: "Lending" }).click();
  await expect(page).toHaveURL(/\/plan\/lending$/);
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/$/);

  await visit(page, "/transactions/trash");
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("[FR-12.7] the focus ring's gap has the page's colour in the dark theme", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "dark"));
  await signIn(page);
  await visit(page, "/transactions");
  const filters = page.getByRole("button", { name: "Filters" });
  await page.keyboard.press("Tab");
  await filters.focus();
  // The box shadow of a focused control lists the gap, then the ring around it.
  await expect(filters).toHaveCSS("box-shadow", /rgb\(23, 23, 28\) 0px 0px 0px 2px/);
});

test("[FR-3.4] a missing page or record says so and offers a way back", async ({ page }) => {
  await signIn(page);
  await page.goto("/nowhere");
  await page.getByRole("link", { name: "Go to Home" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/plan/bills/6730f1a2b3c4d5e6f7a8b999");
  await expect(page.getByText("This bill doesn't exist.")).toBeVisible({ timeout: 2_000 });
  await page.getByRole("link", { name: "Back to Bills" }).click();
  await expect(page).toHaveURL(/\/plan\/bills$/);
});

test("[FR-3.8] offline, the page title stays visible and opening the app says why", async ({
  page,
  context,
}) => {
  await signIn(page);
  await visit(page, "/settings");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await context.setOffline(true);
  const banner = page.getByRole("status").filter({ hasText: "You're offline" });
  await expect(banner).toBeVisible();
  const title = page.getByRole("heading", { level: 1 });
  const [bannerBox, titleBox] = [await banner.boundingBox(), await title.boundingBox()];
  expect(titleBox?.y).toBeGreaterThanOrEqual((bannerBox?.y ?? 0) + (bannerBox?.height ?? 0));
  await page.reload();
  await expect(page.getByText("You're offline. Connect to the internet")).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(title).toBeVisible();
});

test("[FR-12.2] on a phone held sideways, the bottom part leaves the page readable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 740, height: 360 });
  await signIn(page);
  for (const path of ["/", "/transactions", "/reports", "/plan/lending"]) {
    await visit(page, path);
    const actions = page.getByRole("region", { name: "Actions" });
    await expect(actions, path).toBeInViewport({ ratio: 1 });
    expect((await actions.boundingBox())?.height, path).toBeLessThanOrEqual(90);
  }
  await visit(page, "/settings");
  await expect(page.getByRole("region", { name: "Actions" })).toHaveCount(0);
});

test("[FR-6.12] deleting a goal goes to the list without asking for the goal again", async ({
  page,
}, testInfo) => {
  const name = `Goal ${testInfo.project.name} ${Date.now()}`;
  const missing: string[] = [];
  page.on("response", (res) => {
    if (res.status() === 404) missing.push(res.url());
  });
  await signIn(page);
  await visit(page, "/plan/goals");
  await page.getByRole("button", { name: "New", exact: true }).click();
  const form = page.getByRole("dialog", { name: "New goal" });
  await form.getByLabel("Name").fill(name);
  await form.getByRole("textbox", { name: "Target" }).fill("5000");
  await form.getByRole("button", { name: "Save" }).click();
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await page.getByRole("button", { name: "Delete goal" }).click();
  const confirm = page.getByRole("alertdialog", { name: `Delete ${name}?` });
  await confirm.getByRole("button", { name: "Delete goal" }).click();
  await expect(page).toHaveURL(/\/plan\/goals$/);
  await expect(page.getByRole("link", { name: new RegExp(name) })).toHaveCount(0);
  expect(missing).toEqual([]);
});

test("[FR-3.4] [FR-12.7] every stop of the Tab key shows the focus ring, in both themes", async ({
  page,
}) => {
  await signIn(page);
  for (const theme of ["light", "dark"]) {
    await visit(page, "/");
    await page.evaluate((value) => localStorage.setItem("theme", value), theme);
    for (const path of PAGES) {
      await visit(page, path);
      await page.keyboard.press("Tab");
      for (let stop = 0; stop < 12; stop++) {
        await expect.poll(() => focusRing(page), { message: `${theme} ${path}` }).toBe("ring");
        await page.keyboard.press("Tab");
      }
    }
  }
});

test("[FR-3.4] a dialog has no line around it (UI.md 4.5)", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await signIn(page);
  await visit(page, "/transactions");
  await page.getByRole("button", { name: "Add expense" }).click();
  const dialog = page.getByRole("dialog", { name: "Add transaction" });
  await expect(dialog).toHaveCSS("border-top-width", "0px");
});
