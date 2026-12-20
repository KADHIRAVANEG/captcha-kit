import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:3100",
    browserName: "chromium",
    launchOptions: process.env.BROWSER_EXECUTABLE ? {
      executablePath: process.env.BROWSER_EXECUTABLE,
      args: process.env.BROWSER_NO_SANDBOX ? ["--no-sandbox"] : [],
    } : {},
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node examples/demo/server.mjs",
    url: "http://127.0.0.1:3100",
    // Browser fixtures exercise the in-memory demo; real Redis is covered by test:ci.
    // Do not inherit a release-check REDIS_URL and require an unrelated signing secret.
    env: { PORT: "3100", REDIS_URL: "" },
    reuseExistingServer: !process.env.CI,
  },
});
