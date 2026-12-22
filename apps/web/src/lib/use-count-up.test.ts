// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCountUp } from "./use-count-up.js";

function motionPreference(reduced: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: reduced, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("useCountUp", () => {
  it("[FR-12.3] shows the first value at once, then counts to a new one", () => {
    motionPreference(false);
    const { result, rerender } = renderHook(({ value }) => useCountUp(value), {
      initialProps: { value: 1000 },
    });
    expect(result.current).toBe(1000);

    rerender({ value: 2000 });
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(result.current).toBeGreaterThan(1000);
    expect(result.current).toBeLessThan(2000);

    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(result.current).toBe(2000);
  });

  it("[FR-12.3] jumps straight to the new value with reduced motion", () => {
    motionPreference(true);
    const { result, rerender } = renderHook(({ value }) => useCountUp(value), {
      initialProps: { value: 1000 },
    });
    rerender({ value: 5000 });
    expect(result.current).toBe(5000);
  });
});
