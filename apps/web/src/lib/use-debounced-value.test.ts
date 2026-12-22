import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "./use-debounced-value.js";

describe("useDebouncedValue", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("[FR-4.13] waits until typing pauses before passing the value on", () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 200), {
      initialProps: { value: "" },
    });

    rerender({ value: "s" });
    act(() => {
      vi.advanceTimersByTime(150);
    });
    rerender({ value: "sw" });
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(result.current).toBe("");

    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(result.current).toBe("sw");
  });
});
