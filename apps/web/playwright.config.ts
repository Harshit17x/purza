import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  workers: 1,
  timeout: 90000,
  expect: { timeout: 12000 },
  use: { baseURL: "http://127.0.0.1:3348", trace: "retain-on-failure" },
  webServer: {
    command:
      "pnpm exec next " +
      (process.env.PURZA_E2E_DEV === "1" ? "dev" : "start") +
      " --hostname 127.0.0.1 --port 3348",
    url: "http://127.0.0.1:3348/",
    reuseExistingServer: false,
    timeout: 60000,
  },
});
