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
  webServer: {
    command: "npm start",
    env: {
      DATA_DIR: ".data-test",
      PORT: "3147",
      AI_URL: "",
      AI_MODEL: "",
      SECURE_COOKIE: "",
    },
    url: "http://127.0.0.1:3147",
  },
});
