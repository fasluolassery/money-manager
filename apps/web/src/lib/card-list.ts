/** A list of separate cards: one column, two in the wide layout (UI.md 4.8). */
export const CARD_LIST_CLASS = "grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6";

/** A card that opens something: as tall as its row, with a border that answers the mouse. */
export const CARD_LINK_CLASS =
  "block h-full rounded-[var(--radius-lg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 [&>*]:transition-colors hover:[&>*]:border-primary/40";

/** Settings and a record's details: one column that stays readable, centred on a laptop (UI.md 4.8). */
export const SINGLE_COLUMN_CLASS = "mx-auto w-full max-w-2xl";
