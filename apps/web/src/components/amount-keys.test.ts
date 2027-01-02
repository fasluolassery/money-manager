import { describe, expect, it } from "vitest";
import { type AmountKey, pressKey } from "./amount-keys.js";

describe("pressKey", () => {
  it.each<[string, AmountKey, string]>([
    ["", "5", "5"],
    ["12", "5", "125"],
    ["", ".", "0."],
    ["0", "5", "5"],
    ["0", "0", "0"],
    ["1.", "2", "1.2"],
    ["1.2", "5", "1.25"],
    ["5", "delete", ""],
    ["1.2", "delete", "1."],
    ["", "delete", ""],
  ])('[FR-4.7] "%s" then %s gives "%s"', (typed, key, result) => {
    expect(pressKey(typed, key)).toBe(result);
  });

  it.each<[string, AmountKey]>([
    ["1.25", "3"],
    ["1.", "."],
    ["1.2", "."],
    ["10000000", "1"],
    ["10000000.0", "1"],
  ])('[FR-4.10] "%s" ignores %s, which would make it no valid amount', (typed, key) => {
    expect(pressKey(typed, key)).toBe(typed);
  });
});
