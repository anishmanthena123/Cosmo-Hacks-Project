import { test, expect } from "@playwright/test";
test("authorized browser import uses private processing, library rename and delete", async ({
  page,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Get Started");
  await page
    .getByLabel("Email address")
    .fill(crypto.randomUUID() + "@example.org");
  await page.getByLabel("Password", { exact: true }).fill(crypto.randomUUID());
  await click("Create account");
  await click("Upload Film");
  await click("Video link");
  const field = page.getByLabel("Authorized video URL");
  await field.fill("http://localhost/f.mp4");
  await expect(page.getByRole("alert")).toContainText("public HTTPS");
  await field.fill("https://youtube.com/watch?v=abcdefghijk");
  await expect(page.getByText(/Provider playback only/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Upload film", exact: true }),
  ).toHaveCount(0);
  await page.route("https://video.example.org/*", (r) =>
    r.fulfill({
      path: "web/drive.mp4",
      headers: {
        "access-control-allow-origin": "*",
        "content-type": "video/mp4",
      },
    }),
  );
  await field.fill("https://video.example.org/game.mp4");
  await click("Preview link");
  await expect(page.getByText("game.mp4", { exact: true })).toBeVisible();
  await page.getByLabel("Team", { exact: true }).fill("Sparks");
  await click("Upload film");
  await expect(page.getByText("Tag play", { exact: true })).toBeVisible({
    timeout: 16000,
  });
  await click("Film Library");
  await expect(page.locator(".asset")).toContainText("Direct");
  await click("List view");
  page.once("dialog", (d) => d.accept("Playoffs"));
  await click("Rename film");
  await expect(page.locator(".asset")).toContainText("Playoffs");
  await click("Report ↗");
  await expect(page.getByLabel("Opponent", { exact: true })).toHaveValue(
    "Sparks",
  );
  await click("Film Library");
  page.once("dialog", (d) => d.accept());
  await click("Delete film");
  await expect(page.locator(".asset")).toHaveCount(0);
});
