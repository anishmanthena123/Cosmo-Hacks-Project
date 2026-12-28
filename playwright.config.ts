import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 45000,
  use: {
    baseURL: "http://127.0.0.1:3147",
    launchOptions: {
      executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
    },
  },
  webServer: [
    {
      command: "node --import tsx tests/provider.ts",
      url: "http://127.0.0.1:3148/api/health",
    },
    {
      command: "npm start",
      env: {
        PORT: "3147",
        RENDER: "true",
        AI_URL: "",
        AI_MODEL: "",
        AI_KEY: "",
      },
      url: "http://127.0.0.1:3147/api/health",
    },
  ],
});
