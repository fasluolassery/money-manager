import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { escapeRegex, startsWithIgnoringCase } from "./regex.js";

describe("escapeRegex", () => {
  it("[FR-4.13] turns special characters into literals", () => {
    expect(escapeRegex(".*")).toBe("\\.\\*");
    expect(escapeRegex("a+b(c)[d]{e}|f^g$h?i\\j")).toBe(
      "a\\+b\\(c\\)\\[d\\]\\{e\\}\\|f\\^g\\$h\\?i\\\\j",
    );
  });

  it("[FR-4.13] an escaped prefix only matches text that starts with it", () => {
    fc.assert(
      fc.property(fc.string({ minLength: 1 }), fc.string(), fc.string(), (prefix, rest, other) => {
        const { $regex, $options } = startsWithIgnoringCase(prefix);
        const pattern = new RegExp($regex, $options);
        expect(pattern.test(`${prefix}${rest}`)).toBe(true);
        expect(pattern.test(other)).toBe(other.toLowerCase().startsWith(prefix.toLowerCase()));
      }),
    );
  });
});
