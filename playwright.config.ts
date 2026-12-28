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
      command: "npm start",
      env: {
        RENDER: "",
        DATABASE_URL: "",
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
        RESEND_API_KEY: "",
        DATA_DIR: ".data-test",
        PORT: "3147",
        AI_URL: "",
        AI_MODEL: "",
        SECURE_COOKIE: "",
        SMTP_HOST: "",
        REQUIRE_EMAIL_VERIFICATION: "0",
      },
      url: "http://127.0.0.1:3147",
    },
    {
      command: "node --import tsx tests/mail-server.ts --production",
      url: "http://127.0.0.1:3148",
    },
  ],
});
