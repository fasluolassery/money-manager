/** Outgo's own icons (UI.md 4.6), grouped by use: food, transport, home, shopping and so on. */
export const ICON_NAMES = [
  "burger",
  "cutlery",
  "coffee",
  "basket",
  "bus",
  "car",
  "bike",
  "train",
  "plane",
  "fuel",
  "house",
  "receipt",
  "bulb",
  "drop",
  "wifi",
  "phone",
  "sofa",
  "wrench",
  "bag",
  "shirt",
  "gift",
  "box",
  "heart",
  "pill",
  "dumbbell",
  "play",
  "gamepad",
  "music",
  "book",
  "camera",
  "briefcase",
  "wallet",
  "coins",
  "bank",
  "card",
  "exchange",
  "target",
  "beach",
  "laptop",
  "lifebuoy",
  "graduation",
  "paw",
  "tag",
  "star",
] as const;
export type IconName = (typeof ICON_NAMES)[number];

/** The icon colours (UI.md 4.1), in the order that keeps neighbours easy to tell apart. */
export const ICON_COLOURS = [
  "violet",
  "orange",
  "teal",
  "plum",
  "amber",
  "pink",
  "blue",
  "green",
  "slate",
] as const;
export type IconColour = (typeof ICON_COLOURS)[number];

/** How a category or a savings goal looks: its icon and the icon's colour (FR-5.3, FR-6.1). */
export type IconLook = { icon: IconName; colour: IconColour };

/** A new category starts with this, and so does anything without a better match. */
export const PLAIN_LOOK: IconLook = { icon: "tag", colour: "slate" };

/** The built-in Lending category, and lending records in lists (FR-5.4). */
export const LENDING_LOOK: IconLook = { icon: "exchange", colour: "plum" };

/** A savings goal gets this when I don't choose (FR-6.1). */
export const GOAL_LOOK: IconLook = { icon: "target", colour: "violet" };
