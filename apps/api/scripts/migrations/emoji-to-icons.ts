import { GOAL_LOOK, type IconLook, LENDING_LOOK, PLAIN_LOOK } from "@money-manager/shared";
import type { Collection, Db } from "mongodb";
import { CATEGORIES_COLLECTION } from "../../src/modules/categories/categories.collection.js";
import { DEFAULT_CATEGORIES } from "../../src/modules/categories/categories.domain.js";
import { GOALS_COLLECTION } from "../../src/modules/goals/goals.collection.js";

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
  "🌴": { icon: "beach", colour: "blue" },
  "💻": { icon: "laptop", colour: "slate" },
  "🛟": { icon: "lifebuoy", colour: "orange" },
  "🎓": { icon: "graduation", colour: "violet" },
  "🎒": { icon: "graduation", colour: "violet" },
  "🐶": { icon: "paw", colour: "amber" },
  "🐱": { icon: "paw", colour: "amber" },
  "⭐": { icon: "star", colour: "amber" },
};

/** The icon and colour for an old emoji, or `fallback` when nothing matches. */
export function lookForEmoji(emoji: string, fallback: IconLook): IconLook {
  // Some keyboards add an invisible "show as emoji" mark, which the lists above leave out.
  const plain = emoji.replaceAll("\uFE0F", "");
  if (plain === "🤝") return LENDING_LOOK;
  const match = DEFAULT_CATEGORIES.find(({ name }) => name === DEFAULT_EMOJI[plain]);
  if (match !== undefined) return { icon: match.icon, colour: match.colour };
  return PICKED_EMOJI[plain] ?? fallback;
}

/** A category or goal from before it had a colour: categories kept the emoji in `emoji`, goals in `icon`. */
type EmojiRecord = { emoji?: string; icon?: string; colour?: string; version: number };

type Options = { apply: boolean; now: Date };

async function convert(
  records: Collection<EmojiRecord>,
  { apply, now, field, fallback }: Options & { field: "emoji" | "icon"; fallback: IconLook },
): Promise<number> {
  const found = await records.find({ colour: { $exists: false } }).toArray();
  if (!apply || found.length === 0) return found.length;
  await records.bulkWrite(
    found.map((record) => ({
      updateOne: {
        filter: { _id: record._id, version: record.version, colour: { $exists: false } },
        update: {
          $set: { ...lookForEmoji(record[field] ?? "", fallback), updatedAt: now },
          $unset: { emoji: true },
          $inc: { version: 1 },
        },
      },
    })),
  );
  return found.length;
}

/**
 * Gives every category (FR-5.3) and goal (FR-6.1) that still has an emoji an icon and a colour.
 * Returns how many it found; with `apply` false it changes nothing. Running it again finds none.
 * The version goes up, so an open tab can't save over the change (DESIGN 4.7).
 */
export async function migrateEmojiToIcons(db: Db, options: Options) {
  const categories = await convert(db.collection(CATEGORIES_COLLECTION), {
    ...options,
    field: "emoji",
    fallback: PLAIN_LOOK,
  });
  const goals = await convert(db.collection(GOALS_COLLECTION), {
    ...options,
    field: "icon",
    fallback: GOAL_LOOK,
  });
  return { categories, goals };
}
