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
    env: { PORT: "3100" },
    reuseExistingServer: !process.env.CI,
  },
});
