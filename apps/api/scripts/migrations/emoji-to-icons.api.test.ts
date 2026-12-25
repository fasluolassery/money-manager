import { PLAIN_LOOK } from "@money-manager/shared";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ensureIndexes } from "../../src/db/indexes.js";
import { DEFAULT_CATEGORIES } from "../../src/modules/categories/categories.domain.js";
import { type AuthTestContext, createAuthTestContext } from "../../src/test-support/auth-app.js";
import {
  buildCategoryDocument,
  buildGoalDocument,
  buildUserId,
} from "../../src/test-support/builders.js";
import { lookForEmoji, migrateEmojiToIcons } from "./emoji-to-icons.js";

const NOW = new Date("2026-12-25T10:00:00.000Z");
const OLD_DEFAULTS = ["🍔", "🚌", "🏠", "🧾", "🛍️", "💊", "🎬", "📦", "💼", "💰", "🤝"];

let ctx: AuthTestContext;

beforeEach(async () => {
  ctx = await createAuthTestContext();
});

afterEach(async () => {
  await ctx.close();
});

const categories = () => ctx.db.db.collection("categories");
const stored = () => categories().find().sort({ name: 1 }).toArray();

/** Categories as they were saved before icons, which today's validator would refuse. */
async function insertWithEmoji(emojis: Record<string, string>) {
  const userId = buildUserId();
  const documents = Object.entries(emojis).map(([name, emoji]) => {
    const { icon: _icon, colour: _colour, ...rest } = buildCategoryDocument({ userId, name });
    return { ...rest, emoji };
  });
  await categories().insertMany(documents, { bypassDocumentValidation: true });
}

describe("lookForEmoji", () => {
  it("[FR-5.4] gives each old default emoji the look new users get", () => {
    expect(OLD_DEFAULTS.map((emoji) => lookForEmoji(emoji, PLAIN_LOOK))).toEqual(
      DEFAULT_CATEGORIES.map(({ icon, colour }) => ({ icon, colour })),
    );
  });
});

describe("migrateEmojiToIcons", () => {
  it("[FR-5.3] converts every category, with the tag for an emoji that has no match", async () => {
    await insertWithEmoji({ Cafe: "☕", Food: "🍔", Odd: "🦄" });

    expect(await migrateEmojiToIcons(ctx.db.db, { apply: true, now: NOW })).toEqual({
      categories: 3,
      goals: 0,
    });

    const after = await stored();
    expect(after).toMatchObject([
      { name: "Cafe", icon: "coffee", colour: "amber", version: 2, updatedAt: NOW },
      { name: "Food", icon: "burger", colour: "orange", version: 2 },
      { name: "Odd", icon: "tag", colour: "slate", version: 2 },
    ]);
    expect(after.some((category) => "emoji" in category)).toBe(false);
    // The result passes today's validator, so the app can go on changing these categories.
    await ensureIndexes(ctx.db.db);
    await expect(categories().updateMany({}, { $set: { version: 3 } })).resolves.toBeTruthy();
  });

  it("[FR-5.3] changes nothing when it runs again, or without apply", async () => {
    await insertWithEmoji({ Food: "🍔" });
    const before = await stored();

    expect(await migrateEmojiToIcons(ctx.db.db, { apply: false, now: NOW })).toEqual({
      categories: 1,
      goals: 0,
    });
    expect(await stored()).toEqual(before);

    await migrateEmojiToIcons(ctx.db.db, { apply: true, now: NOW });
    const converted = await stored();
    expect(await migrateEmojiToIcons(ctx.db.db, { apply: true, now: new Date() })).toEqual({
      categories: 0,
      goals: 0,
    });
    expect(await stored()).toEqual(converted);
  });

  it("[FR-6.1] converts every goal once, with the target for an emoji that has no match", async () => {
    const goals = ctx.db.db.collection("goals");
    const old = [
      ["Goa trip", "🏖️"],
      ["Mystery", "🦄"],
    ].map(([name = "", icon]) => {
      const { colour: _colour, ...rest } = buildGoalDocument({ name });
      return { ...rest, icon };
    });
    await goals.insertMany(old, { bypassDocumentValidation: true });

    const first = await migrateEmojiToIcons(ctx.db.db, { apply: true, now: NOW });
    const converted = await goals.find().sort({ name: 1 }).toArray();
    const second = await migrateEmojiToIcons(ctx.db.db, { apply: true, now: new Date() });

    expect(first).toEqual({ categories: 0, goals: 2 });
    expect(converted).toMatchObject([
      { name: "Goa trip", icon: "beach", colour: "blue", version: 2, targetAmount: 2_000_000 },
      { name: "Mystery", icon: "target", colour: "violet", version: 2 },
    ]);
    expect(second).toEqual({ categories: 0, goals: 0 });
    expect(await goals.find().sort({ name: 1 }).toArray()).toEqual(converted);
  });
});
