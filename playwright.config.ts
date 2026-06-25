import { defineConfig, devices } from "@playwright/test";

const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100";
const useWebServer = process.env.PLAYWRIGHT_USE_WEBSERVER !== "0";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 90_000,
  expect: {
    timeout: 10_000,
  },
  retries: 0,
  reporter: [["list"]],
  outputDir: "test-results/playwright",
  use: {
    baseURL: baseUrl,
    headless: true,
    trace: "retain-on-failure",
  },
  webServer: useWebServer
    ? {
        command: "corepack pnpm --filter @postamat/admin-web-app run dev --host 127.0.0.1 --port 3100",
        url: "http://127.0.0.1:3100",
        env: {
          VITE_CORE_API_BASE_URL: process.env.VITE_CORE_API_BASE_URL ?? "http://127.0.0.1:8080",
        },
        reuseExistingServer: true,
        timeout: 120_000,
      }
    : undefined,
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
