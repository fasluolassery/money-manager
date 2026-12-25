// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ICON_COLOURS, ICON_NAMES } from "@money-manager/shared/icons";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ICON_PATHS } from "./icon-paths.js";
import { IconTile } from "./index.js";

type Rgb = [number, number, number];

const styles = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../../styles.css"),
  "utf8",
);
const [, light = "", dark = ""] = /:root \{([^}]*)\}[\s\S]*?\.dark \{([^}]*)\}/.exec(styles) ?? [];
const THEMES = { light, dark };

/** The share of its colour an icon's tile has, as in the `/12` classes. */
const TILE_STRENGTH = 0.12;

function token(theme: string, name: string): Rgb {
  const hex = new RegExp(`--${name}: #([0-9a-f]{6});`).exec(theme)?.[1];
  if (hex === undefined) throw new Error(`No token --${name}`);
  const value = Number.parseInt(hex, 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

/** Relative luminance, as WCAG defines it. */
function luminance(colour: Rgb): number {
  const [r, g, b] = colour.map((part) => {
    const share = part / 255;
    return share <= 0.03928 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  }) as Rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Rgb, b: Rgb): number {
  const [lighter = 0, darker = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

describe("IconTile", () => {
  it.each(ICON_NAMES)("[FR-5.3] draws %s", (icon) => {
    const { container } = render(<IconTile icon={icon} colour="violet" />);
    const drawn = [...container.querySelectorAll("path")].map((path) => path.getAttribute("d"));
    expect(drawn).toEqual([ICON_PATHS[icon].soft, ICON_PATHS[icon].solid]);
    expect(drawn.every((path) => path?.startsWith("M"))).toBe(true);
  });

  it("[FR-5.3] is hidden from screen readers", () => {
    const { container } = render(<IconTile icon="burger" colour="orange" />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
  });

  const cases = ICON_COLOURS.flatMap((colour) => [
    { colour, name: "light" as const },
    { colour, name: "dark" as const },
  ]);
  it.each(cases)("[FR-5.3] $colour stands out from its tile in the $name theme", (testCase) => {
    const theme = THEMES[testCase.name];
    const icon = token(theme, `icon-${testCase.colour}`);
    const surface = token(theme, "surface");
    const tile = icon.map(
      (part, i) => part * TILE_STRENGTH + (surface[i] ?? 0) * (1 - TILE_STRENGTH),
    ) as Rgb;
    expect(contrast(icon, tile)).toBeGreaterThanOrEqual(3);
  });
});
