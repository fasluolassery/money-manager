import { describe, expect, it } from "vitest";
import { ApiError } from "./api-client.js";
import { shouldRetry } from "./should-retry.js";

describe("shouldRetry", () => {
  it("retries a failed read twice (DESIGN 8.4)", () => {
    const error = new Error("lost");
    expect([0, 1, 2].map((count) => shouldRetry(count, error))).toEqual([true, true, false]);
  });

  it("never retries an answer that can't change, such as a deleted record", () => {
    expect(shouldRetry(0, new ApiError("NOT_FOUND", "Gone"))).toBe(false);
  });
});
