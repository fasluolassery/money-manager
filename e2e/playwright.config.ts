import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const baseURL = `http://localhost:${PORT}`;

/**
 * End-to-end tests against the production build (DESIGN 10.2, Spec Rule 16), in the two primary
 * profiles (FR-3.4): a mid-range Android phone and a laptop, both in Chrome.
 */
export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  forbidOnly: process.env.CI !== undefined,
  retries: 0,
  workers: 1,
  reporter: process.env.CI === undefined ? "list" : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    // A stuck step fails on its own, with its call log, before the whole test times out.
    actionTimeout: 10_000,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "phone", use: { ...devices["Pixel 7"] } },
    {
      name: "laptop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } },
    },
  ],
  webServer: {
    command: "node server.mjs",
    url: `${baseURL}/api/health`,
    reuseExistingServer: process.env.CI === undefined,
    timeout: 120_000,
    // Killed outright, the server would leave its 300 MB test database behind in /tmp.
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
    stdout: "pipe",
    stderr: "pipe",
  },
});
