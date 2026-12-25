import { type IconLook, LENDING_LOOK, PLAIN_LOOK } from "@money-manager/shared";
import type { Db } from "mongodb";
import { CATEGORIES_COLLECTION } from "../../src/modules/categories/categories.collection.js";
import { DEFAULT_CATEGORIES } from "../../src/modules/categories/categories.domain.js";

/** The emoji each default category had, so it gets the look new users get (FR-5.4). */
const DEFAULT_EMOJI: Record<string, string> = {
  "🍔": "Food",
  "🚌": "Transport",
  "🏠": "Rent",
  "🧾": "Bills",
  "🛍": "Shopping",
  "💊": "Health",
  "🎬": "Entertainment",
  "📦": "Other",
  "💼": "Salary",
  "💰": "Other income",
};

/** Emoji from the old picker that have a clear match among the icons. */
const PICKED_EMOJI: Record<string, IconLook> = {
  "🍕": { icon: "cutlery", colour: "orange" },
  "🍜": { icon: "cutlery", colour: "orange" },
  "🍣": { icon: "cutlery", colour: "orange" },
  "🍱": { icon: "cutlery", colour: "orange" },
  "☕": { icon: "coffee", colour: "amber" },
  "🛒": { icon: "basket", colour: "green" },
  "🚗": { icon: "car", colour: "blue" },
  "🚕": { icon: "car", colour: "amber" },
  "🚐": { icon: "car", colour: "blue" },
  "🛻": { icon: "car", colour: "blue" },
  "🚆": { icon: "train", colour: "blue" },
  "✈": { icon: "plane", colour: "blue" },
  "🛵": { icon: "bike", colour: "blue" },
  "🚲": { icon: "bike", colour: "green" },
  "⛽": { icon: "fuel", colour: "orange" },
  "💡": { icon: "bulb", colour: "amber" },
  "📱": { icon: "phone", colour: "slate" },
  "🌊": { icon: "drop", colour: "blue" },
  "🛋": { icon: "sofa", colour: "violet" },
  "🔧": { icon: "wrench", colour: "slate" },
  "👕": { icon: "shirt", colour: "pink" },
  "👜": { icon: "bag", colour: "pink" },
  "🎁": { icon: "gift", colour: "pink" },
  "🏥": { icon: "heart", colour: "teal" },
  "🩺": { icon: "heart", colour: "teal" },
  "💉": { icon: "pill", colour: "teal" },
  "🏃": { icon: "dumbbell", colour: "teal" },
  "🧘": { icon: "dumbbell", colour: "teal" },
  "🎮": { icon: "gamepad", colour: "green" },
  "🎵": { icon: "music", colour: "green" },
  "🎤": { icon: "music", colour: "green" },
  "📚": { icon: "book", colour: "green" },
  "🎯": { icon: "target", colour: "violet" },
  "🏦": { icon: "bank", colour: "green" },
  "💳": { icon: "card", colour: "violet" },
  "💵": { icon: "coins", colour: "green" },
  "🪙": { icon: "coins", colour: "amber" },
  "🏖": { icon: "beach", colour: "blue" },
  "⛱": { icon: "beach", colour: "blue" },
};

/** The icon and colour for a category's old emoji; the plain tag when nothing matches. */
export function lookForEmoji(emoji: string): IconLook {
  // Some keyboards add an invisible "show as emoji" mark, which the lists above leave out.
  const plain = emoji.replaceAll("\uFE0F", "");
  if (plain === "🤝") return LENDING_LOOK;
  const match = DEFAULT_CATEGORIES.find(({ name }) => name === DEFAULT_EMOJI[plain]);
  if (match !== undefined) return { icon: match.icon, colour: match.colour };
  return PICKED_EMOJI[plain] ?? PLAIN_LOOK;
}

/** A category as it was stored before it had an icon. */
type EmojiCategory = { emoji?: string; version: number };

/**
 * Gives every category that still has an emoji an icon and a colour (FR-5.3) and removes the
 * emoji. Returns how many it found; with `apply` false it changes nothing. Running it again finds
 * none. The version goes up, so an open tab can't save over the change (DESIGN 4.7).
 */
export async function migrateCategoryIcons(
  db: Db,
  { apply, now }: { apply: boolean; now: Date },
): Promise<number> {
  const categories = db.collection<EmojiCategory>(CATEGORIES_COLLECTION);
  const found = await categories.find({ emoji: { $exists: true } }).toArray();
  if (!apply || found.length === 0) return found.length;
  await categories.bulkWrite(
    found.map(({ _id, emoji = "" }) => ({
      updateOne: {
        filter: { _id, emoji },
        update: {
          $set: { ...lookForEmoji(emoji), updatedAt: now },
          $unset: { emoji: true },
          $inc: { version: 1 },
        },
      },
    })),
  );
  return found.length;
}
