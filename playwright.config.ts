import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PORT ?? 3000);
const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  expect: { timeout: 15_000 },
  // prefers-reduced-motion disables smooth scrolling, which otherwise races click scrolling on long mobile pages
  use: { baseURL, trace: "on-first-retry", reducedMotion: "reduce" },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : {
        command: `pnpm exec next dev --port ${port}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        env: {
          AI_PROVIDER: "mock",
          CRON_SECRET: "e2e-cron-secret-0123456789",
          PAYMENT_PROVIDER: "mock",
          MOCK_WEBHOOK_SECRET: "e2e-mock-webhook-secret-0123456789",
        },
        timeout: 120_000,
      },
});
