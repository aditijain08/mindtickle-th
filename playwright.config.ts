import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests for the assistant, in a real browser at the mock's real timing.
 * `npm run test:e2e`. Uses the installed Google Chrome (no browser download); the test cases
 * these cover are listed in docs/test-cases.md.
 */
const PORT = 5174;

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  timeout: 45_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}/`,
    channel: "chrome",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1440, height: 900 } }, testIgnore: "mobile.e2e.ts" },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" }, testMatch: "mobile.e2e.ts" },
  ],
  webServer: {
    command: `npm run dev -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: true,
  },
});
