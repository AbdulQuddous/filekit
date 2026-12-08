import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.FILEKIT_TEST_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${port}`;
const browser = process.env.PLAYWRIGHT_BROWSER;
const device = browser === "firefox" ? "Desktop Firefox" : browser === "webkit" ? "Desktop Safari" : "Desktop Chrome";

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: !!process.env.CI,
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  use: {
    ...devices[device],
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/serve-export.mjs",
    url: baseURL,
    reuseExistingServer: false,
  },
});
