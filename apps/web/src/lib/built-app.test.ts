import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), "../../dist");
const readBuilt = (file: string) => readFileSync(resolve(DIST, file), "utf8");

// CI builds first, so there a missing build must fail these tests, never skip them (DESIGN 10.2).
// biome-ignore lint/style/noProcessEnv: only a test asks whether it runs in CI; the app never does.
const nothingBuilt = !existsSync(DIST) && process.env.CI === undefined;

// Inline script: a <script> with content but no src (type="module" with src is fine).
const INLINE_SCRIPT = /<script(?![^>]*\bsrc\s*=)[^>]*>\s*\S/i;

describe.skipIf(nothingBuilt)("the built app", () => {
  it("[FR-3.1] has a manifest with the fields an installed app needs", () => {
    const manifest = JSON.parse(readBuilt("manifest.webmanifest")) as Record<string, unknown>;
    expect(manifest.name).toBe("Outgo");
    expect(manifest.short_name).toBe("Outgo");
    expect(manifest.theme_color).toBe("#F3F1F8");
    expect(manifest.background_color).toBe("#F3F1F8");
    expect(manifest.display).toBe("standalone");
    const icons = manifest.icons as Array<{ purpose?: string; sizes: string }>;
    expect(icons.length).toBeGreaterThanOrEqual(3);
    expect(icons.some((i) => i.sizes === "192x192")).toBe(true);
    expect(icons.some((i) => i.sizes === "512x512")).toBe(true);
    expect(icons.some((i) => i.purpose === "maskable")).toBe(true);
  });

  it("[FR-3.6] has a service worker that never caches the API", () => {
    // Workbox serialises /\/api\// as the RegExp literal and pairs it with the handler name.
    expect(readBuilt("sw.js")).toMatch(/api.*NetworkOnly/s);
  });

  it("[FR-3.5] contains no inline <script> elements (DESIGN 7.6)", () => {
    expect(readBuilt("index.html")).not.toMatch(INLINE_SCRIPT);
  });
});
