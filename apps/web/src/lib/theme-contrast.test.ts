import { describe, expect, it } from "vitest";
import { contrast, THEMES, token } from "./theme-contrast-test-support.js";

/** Every text colour and what it is written on (UI.md 4.1). */
const TEXT_ON: Record<string, string[]> = {
  text: ["background", "surface", "surface-muted", "primary-soft"],
  "text-muted": ["background", "surface", "surface-muted", "primary-soft"],
  primary: ["background", "surface", "surface-muted", "primary-soft"],
  income: ["background", "surface", "surface-muted"],
  alert: ["background", "surface", "surface-muted", "alert-soft"],
  "primary-foreground": ["primary", "alert"],
  "action-foreground": ["action"],
  "panel-text": ["panel", "panel-raised"],
  "panel-muted": ["panel", "panel-raised"],
  "panel-alert": ["panel"],
};

const pairs = Object.entries(TEXT_ON).flatMap(([text, grounds]) =>
  grounds.flatMap((ground) => [
    { text, ground, name: "light" as const },
    { text, ground, name: "dark" as const },
  ]),
);

describe("colour tokens", () => {
  it.each(pairs)("$text is readable on $ground in the $name theme", ({ text, ground, name }) => {
    const theme = THEMES[name];
    expect(contrast(token(theme, text), token(theme, ground))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(["light", "dark"] as const)("bars stand out in the %s theme", (name) => {
    const bar = token(THEMES[name], "primary");
    for (const behind of ["surface", "surface-muted"])
      expect(contrast(bar, token(THEMES[name], behind))).toBeGreaterThanOrEqual(3);
  });

  it.each(["light", "dark"] as const)(
    "the page differs from what sits on it in the %s theme",
    (name) => {
      const page = token(THEMES[name], "background");
      for (const above of ["surface", "surface-muted"])
        expect(token(THEMES[name], above)).not.toEqual(page);
    },
  );
});
