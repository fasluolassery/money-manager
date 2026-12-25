import { describe, expect, it } from "vitest";
import { cn } from "./utils.js";

/** The type styles in UI.md 4.2. */
const TYPE_STYLES = [
  "text-amount-xl",
  "text-display",
  "text-title",
  "text-heading",
  "text-body",
  "text-label",
  "text-caption",
];

describe("cn", () => {
  it.each(TYPE_STYLES)("[FR-12.1] keeps %s when a text colour follows it", (style) => {
    expect(cn(style, "text-text-muted")).toBe(`${style} text-text-muted`);
  });

  it("[FR-12.1] lets the later type style win and keeps the colour", () => {
    expect(cn("text-body text-text", "text-amount-xl")).toBe("text-text text-amount-xl");
  });

  it("[FR-12.1] lets the later text colour win and keeps the type style", () => {
    expect(cn("text-label text-text", "text-primary")).toBe("text-label text-primary");
  });
});
