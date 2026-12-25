// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readThemeChoice, setThemeChoice } from "./theme.js";

function deviceDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  );
}

const THEME_INIT = readFileSync(
  resolve(dirname(fileURLToPath(import.meta.url)), "../../public/theme-init.js"),
  "utf8",
);

const isDark = () => document.documentElement.classList.contains("dark");

beforeEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme choice", () => {
  it("[FR-12.7] is light until something is chosen", () => {
    expect(readThemeChoice()).toBe("light");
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

  it("[FR-12.7] Follow device uses the device's theme and is remembered", () => {
    deviceDark(true);
    setThemeChoice("system");
    expect(isDark()).toBe(true);
    expect(readThemeChoice()).toBe("system");
  });
});

describe("theme-init.js, before first paint", () => {
  it.each([
    { stored: null, device: "dark", dark: false },
    { stored: "light", device: "dark", dark: false },
    { stored: "dark", device: "light", dark: true },
    { stored: "system", device: "dark", dark: true },
    { stored: "system", device: "light", dark: false },
  ])("[FR-12.7] stored $stored on a $device device: dark is $dark", ({ stored, device, dark }) => {
    deviceDark(device === "dark");
    if (stored !== null) localStorage.setItem("theme", stored);
    runInThisContext(THEME_INIT);
    expect(isDark()).toBe(dark);
  });
});
