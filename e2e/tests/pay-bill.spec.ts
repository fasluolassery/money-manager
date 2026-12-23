// biome-ignore-all lint: temporary trace for the closing Pay sheet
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
  // DEBUG: temporary tracing for the closing Pay sheet.
  page.on("console", (m) => console.log("PAGE", m.text()));
  await page.addInitScript(() => {
    const log = (...a: unknown[]) => console.log("[trace]", performance.now().toFixed(0), ...a);
    document.addEventListener(
      "focusin",
      (e) => log("focusin", (e.target as Element).outerHTML.slice(0, 100)),
      true,
    );
    document.addEventListener(
      "pointerdown",
      (e) => log("pointerdown", (e.target as Element).outerHTML.slice(0, 80)),
      true,
    );
    document.addEventListener("keydown", (e) => log("keydown", e.key), true);
    const push = history.pushState.bind(history);
    history.pushState = (...a) => {
      log("pushState", String(a[2]));
      push(...a);
    };
    const replace = history.replaceState.bind(history);
    history.replaceState = (...a) => {
      log("replaceState", String(a[2]));
      replace(...a);
    };
    new MutationObserver((ms) => {
      for (const m of ms) {
        for (const n of m.removedNodes) {
          if (
            n instanceof Element &&
            (n.matches("[role=dialog]") || n.querySelector("[role=dialog]"))
          )
            log("dialog removed", new Error().stack);
          if (n instanceof Element && n.querySelector("h1"))
            log("h1 subtree removed", n.outerHTML.slice(0, 80));
        }
        for (const n of m.addedNodes) {
          if (
            n instanceof Element &&
            (n.matches("[role=dialog]") || n.querySelector("[role=dialog]"))
          )
            log("dialog added");
        }
        if (
          m.type === "attributes" &&
          m.target instanceof Element &&
          m.target.getAttribute("role") === "dialog"
        )
          log("dialog attr", m.attributeName, m.target.getAttribute(m.attributeName ?? ""));
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["data-state"],
    });
  });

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
  });

  await test.step("see the expense (FR-7.13)", async () => {
    await page.goto("/transactions");
    // A bill payment's note is the bill's name, and it carries the Bill badge.
    const payment = page.getByRole("button", { name: new RegExp(name) });
    await expect(payment).toContainText("₹999");
    await expect(payment).toContainText("Bill");
  });
});
