import { defineConfig, devices } from "@playwright/test";
import { assertSafeDatabase } from "./tests/support/test-env";

assertSafeDatabase();

// The auth client currently expects the app on port 3000.
const baseURL = "http://localhost:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    ...devices["Desktop Chrome"],
    baseURL,
    viewport: { width: 1280, height: 900 },
    actionTimeout: 30_000,
    trace: "retain-on-failure",
  },
  webServer: {
    // Set E2E_SKIP_BUILD=1 to reuse an existing production build
    command: process.env.E2E_SKIP_BUILD
      ? "npx --no-install next start -p 3000"
      : "npx --no-install next build && npx --no-install next start -p 3000",
    url: `${baseURL}/login`,
    reuseExistingServer: false,
    timeout: 600_000,
    env: {
      EMAIL_TRANSPORT: "json",
      GEOCODER: "fake",
      IMAGES: "fake",
      CRON_SECRET: "e2e-cron-secret",
      SUPPORT_EMAIL: "help@example.test",
      BETTER_AUTH_URL: baseURL,
    },
  },
});
