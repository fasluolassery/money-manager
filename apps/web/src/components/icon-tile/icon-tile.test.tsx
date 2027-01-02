// @vitest-environment jsdom
import { ICON_COLOURS, ICON_NAMES } from "@money-manager/shared/icons";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { contrast, type Rgb, THEMES, token } from "@/lib/theme-contrast-test-support.js";
import { ICON_PATHS } from "./icon-paths.js";
import { IconTile } from "./index.js";

/** The share of its colour an icon's tile has, as in the `/12` classes. */
const TILE_STRENGTH = 0.12;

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
