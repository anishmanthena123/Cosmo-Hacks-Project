import { test, expect } from "@playwright/test";
test("sample workspace stays local across navigation, playback and reload", async ({
  page,
}) => {
  const requests: string[] = [];
  page.on("pageerror", (e) => requests.push(e.message));
  await page.route("**/api/**", (r) => {
    requests.push(r.request().url());
    return r.fulfill({ status: 404 });
  });
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Try Demo");
  await expect(page).toHaveURL(/\/demo$/);
  requests.length = 0;
  await page.locator(".film").first().click();
  await expect(page.locator(".overlay")).toContainText("Drive");
  await click("Replay");
  await expect
    .poll(() =>
      page
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0.2);
  await click("Mark studied");
  await click("Upload Film");
  await page.getByLabel("Local video").setInputFiles("web/drive.mp4");
  await click("Open in Film Room");
  await expect(page.getByRole("heading", { name: /drive.mp4/ })).toBeVisible();
  await click("Flashcards");
  await click("Flip card");
  await click("Easy");
  await page.getByLabel("Study mode").selectOption("Video quizzes");
  await click("Play clip");
  await expect(page.getByText(/Two defenders/)).toBeVisible({ timeout: 10000 });
  expect(
    await page.locator("video").evaluate((v) => (v as HTMLVideoElement).paused),
  ).toBe(true);
  await click("Right corner to #24");
  await expect(page.getByText("Correct", { exact: true })).toBeVisible();
  await click("Next exercise");
  await page.reload();
  await expect(page.locator(".film")).toHaveCount(1);
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("cosmo.demo.v1")!).attempts.map(
        (a: { mode: string }) => a.mode,
      ),
    ),
  ).toEqual(["film", "card", "quiz"]);
  await click("Scouting Reports");
  await page.locator(".report .evidence").first().click();
  await click("← Return to Scouting Reports");
  await expect(page.getByLabel("Opponent", { exact: true })).toHaveValue(
    "Harbor Hawks",
  );
  await page
    .getByLabel("Opponent", { exact: true })
    .selectOption("Summit Wolves");
  await expect(page.getByText(/punish a trap/)).toBeVisible();
  await click("Opponent Profiles");
  await click("AI Coach");
  await page.locator("[name=question]").fill("drive");
  await click("Ask coach");
  await expect(page.getByText(/Read the help defender/).first()).toBeVisible();
  for (const s of [
    "Game Plans",
    "Game Day Mode",
    "3 min",
    "Performance Analytics",
    "Profile",
    "Save profile",
    "Overview",
  ])
    await click(s);
  expect(requests).toEqual([]);
  await click("Exit demo");
  await expect(page.getByRole("button", { name: "Try Demo" })).toBeVisible();
});
test("mobile demo", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 780 });
  await page.goto("/demo");
  await page.getByLabel("Navigation").click();
  await page.locator("aside").getByText("Flashcards").click();
  await page.getByText("Flip card").click();
  await page.getByText("Easy", { exact: true }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
});
