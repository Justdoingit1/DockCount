import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "*.spec.ts",
  workers: 1,
  timeout: 100000,
  expect: { timeout: 12000 },
  use: {
    baseURL: process.env.BASE_URL || "http://127.0.0.1:4317",
    headless: true,
    viewport: { width: 1440, height: 940 },
    trace: "off",
    screenshot: "off",
  },
  reporter: "list",
  webServer: process.env.BASE_URL
    ? undefined
    : { command: "node server/main.ts", port: 4317, reuseExistingServer: true },
});
