import { describe, expect, it } from "vitest";
import { isExactlyOneEmoji } from "./emoji.js";

describe("isExactlyOneEmoji", () => {
  it("[FR-5.3] accepts one emoji, a ZWJ sequence, a flag and a keycap", () => {
    for (const emoji of ["🍔", "✈️", "👨‍👩‍👧", "🇮🇳", "1️⃣"]) {
      expect(isExactlyOneEmoji(emoji), emoji).toBe(true);
    }
  });

  it("[FR-5.3] rejects nothing, text, two emoji and non-emoji characters", () => {
    for (const text of ["", "a", "food", "🍔🍕", "你", "É", "1"]) {
      expect(isExactlyOneEmoji(text), text).toBe(false);
    }
  });
});
