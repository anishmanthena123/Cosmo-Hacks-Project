// Test entry point only. Use real app routes and isolate outbound email.
import { mock } from "node:test";
import nodemailer from "nodemailer";
import { writeFileSync } from "node:fs";
Object.assign(process.env, {
  RENDER: "",
  DATABASE_URL: "",
  SUPABASE_URL: "",
  SUPABASE_SERVICE_ROLE_KEY: "",
  RESEND_API_KEY: "",
  DATA_DIR: ".data-mail-test",
  PORT: "3148",
  AI_MODEL: "",
  AI_URL: "",
  SECURE_COOKIE: "",
  SMTP_HOST: "mail.invalid",
  SMTP_FROM: "test@example.org",
  SMTP_USER: "",
  SMTP_PASS: "",
  REQUIRE_EMAIL_VERIFICATION: "1",
});
mock.method(nodemailer, "createTransport", () => ({
  async sendMail({ to, text }: { to: string; text: string }) {
    if (!/^[a-f0-9-]+@example.org$/.test(to)) throw Error("Test address only");
    const code = text.match(/\b[A-F0-9]{16}\b/)?.[0];
    if (!code) throw Error("Missing verification code");
    writeFileSync(".data-mail-test/" + to, code, { mode: 0o600 });
  },
}));
await import("../server.ts");
