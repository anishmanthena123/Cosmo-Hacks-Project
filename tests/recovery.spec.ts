import { test, expect } from "@playwright/test";
import { readFileSync, unlinkSync } from "node:fs";
test.use({ baseURL: "http://127.0.0.1:3148" });
test("signup verification and password reset through the UI", async ({
  page,
}) => {
  const email = crypto.randomUUID() + "@example.org",
    file = ".data-mail-test/" + email;
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  async function enterCode() {
    const field = page.getByLabel("Email code");
    await expect(field).toBeVisible();
    await field.fill(readFileSync(file, "utf8"));
    unlinkSync(file);
  }
  await page.goto("/");
  await click("Create account");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(crypto.randomUUID());
  await click("Create account");
  await enterCode();
  expect((await page.request.get("/api/data")).status()).toBe(401);
  await click("Verify email");
  await expect(page.getByText("Your dashboard")).toBeVisible();
  await click("Sign out");
  await click("Forgot password?");
  await page.getByLabel("Email address").fill(email);
  await click("Send reset code");
  await enterCode();
  const password = crypto.randomUUID();
  await page.getByLabel("New password", { exact: true }).fill(password);
  await click("Update password");
  await expect(page.getByRole("status")).toContainText("Password updated");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await click("Sign in");
  await expect(page.getByText("Your dashboard")).toBeVisible();
});
