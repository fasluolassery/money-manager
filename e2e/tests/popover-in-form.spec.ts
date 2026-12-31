import { expect, test } from "@playwright/test";

test("[FR-8.2] [FR-3.4] a suggestion and a calendar day can be clicked inside a form", async ({
  page,
}, testInfo) => {
  // Both profiles sign in as the same user, so each names its own person.
  const person = `Person ${testInfo.project.name} ${Date.now()}`;
  const signIn = await page.request.post("/api/test/sign-in");
  expect(signIn.status()).toBe(204);
  await page.goto("/plan/lending");
  const form = page.getByRole("dialog", { name: "New lending record" });
  const record = page.getByRole("link", { name: new RegExp(person) });

  await test.step("save a record, so there is a person to suggest", async () => {
    await page.getByRole("button", { name: "New", exact: true }).click();
    await form.getByLabel("Person").fill(person);
    await form.getByLabel("Amount").fill("100");
    await form.getByRole("button", { name: "Save" }).click();
    await expect(record).toHaveCount(1);
  });

  await test.step("pick the person", async () => {
    await page.getByRole("button", { name: "New", exact: true }).click();
    await form.getByLabel("Person").pressSequentially(person.slice(0, -1));
    await page.getByRole("option", { name: person }).click();
    await expect(form.getByLabel("Person")).toHaveValue(person);
  });

  await test.step("pick a due date", async () => {
    await form.getByRole("button", { name: "Optional" }).click();
    await page.getByRole("button", { name: /^Today, / }).click();
    await expect(form.getByRole("button", { name: "Clear" })).toBeVisible();
  });
});
