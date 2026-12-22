// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readThemeChoice, setThemeChoice } from "./theme.js";

function deviceDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme choice", () => {
  it("[FR-12.7] follows the device until something is chosen", () => {
    expect(readThemeChoice()).toBe("system");
  });

  it("[FR-12.7] a chosen theme applies now and is remembered on this device", () => {
    deviceDark(false);
    setThemeChoice("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
    expect(readThemeChoice()).toBe("dark");

    setThemeChoice("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(readThemeChoice()).toBe("light");
  });

  it("[FR-12.7] going back to the device's setting forgets the choice", () => {
    deviceDark(true);
    setThemeChoice("light");
    setThemeChoice("system");
    expect(localStorage.getItem("theme")).toBeNull();
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
