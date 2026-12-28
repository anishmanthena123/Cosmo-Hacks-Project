import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
test("private film to scout, card and timed quiz", async ({
  page,
  browser,
}, info) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (s: string) => button(s).click();
  const fill = (s: string, v: string) =>
    page.getByLabel(s, { exact: true }).fill(v);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("/");
  await expect(page.getByText("Your dashboard")).toBeVisible();
  await click("Profile");
  await fill("Next opponent", "Lions");
  await click("Save profile");
  await expect(button("Saved")).toBeVisible();
  await click("Upload Film");
  const path = info.outputPath("sample.mp4");
  execFileSync("ffmpeg", [
    "-loglevel",
    "error",
    "-f",
    "lavfi",
    "-i",
    "testsrc2=duration=5:size=480x270:rate=25",
    path,
  ]);
  await page.locator("input[type=file]").setInputFiles(path);
  await click("Upload film");
  await expect(button("Tag play")).toBeVisible({ timeout: 12000 });
  const video = page.locator("video");
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.duration))
    .toBe(5);
  await click("Tag play");
  for (const [k, v] of Object.entries({
    type: "Screen",
    observation: "Test pattern",
    advice: "Test cue",
  }))
    await fill(k, v);
  await click("Draw at current frame");
  await page.locator(".draw").click();
  await click("Add video quiz");
  for (const [k, v] of Object.entries({
    question: "Test decision?",
    reason: "Test explanation",
    "Option 1": "First",
    "Option 2": "Second",
  }))
    await fill(k, v);
  await click("Save play");
  await expect(button("Edit & annotate")).toBeVisible();
  await expect(page.locator(".overlay ellipse")).toBeVisible();
  await video.evaluate((v: HTMLVideoElement) => (v.currentTime = 2));
  await expect(page.locator(".overlay ellipse")).toHaveCount(0);
  await click("Scouting Reports");
  await expect(page.getByText("Screen · 1 / 1")).toBeVisible();
  await page.locator(".evidence").first().click();
  await expect(video).toBeVisible();
  await click("Flashcards");
  await click("Flip card");
  await click("Easy");
  await expect(page.getByText("Session complete")).toBeVisible();
  await page.reload();
  await page.locator("aside").getByText("Flashcards").click();
  await expect(page.getByText("Early practice")).toBeVisible();
  await page.getByLabel("Study mode").selectOption("Video quizzes");
  await click("Play clip");
  await expect(button("First")).toBeVisible({ timeout: 8000 });
  const state = () =>
    video.evaluate((v: HTMLVideoElement) => [v.currentTime, v.paused]);
  expect((await state())[1]).toBe(true);
  expect((await state())[0]).toBeCloseTo(2.5, 1);
  await click("First");
  await expect(page.getByText("Correct", { exact: true })).toBeVisible();
  await expect
    .poll(async () => Number((await state())[0]))
    .toBeGreaterThan(2.7);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.screenshot({ path: ".data-test/mobile.png" });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(375);
  await click("Navigation");
  await click("AI Coach");
  await page.getByPlaceholder("Show every pick-and-roll").fill("Screen");
  await click("Ask coach");
  await expect(page.getByText(/Matching film notes/)).toBeVisible();
  await click("Navigation");
  await click("Game Day Mode");
  await click("3 min");
  await expect(page.getByText(/LEFT ·/)).toBeVisible();
  await expect(button("Play clip")).toBeVisible();
  await click("Navigation");
  await click("Performance Analytics");
  await expect(page.getByText("Quiz accuracy · 100%")).toBeVisible();

  const other = await browser.newContext({ baseURL: "http://127.0.0.1:3147" });
  const guest = await other.newPage();
  await guest.goto("/");
  await expect(guest.getByText("Start with a game")).toBeVisible();
  await expect(guest.locator(".film")).toHaveCount(0);
  for (const path of ["data", "video/drive", "auth", "upload"])
    expect((await guest.request.get("/api/" + path)).status()).toBe(404);
  await other.close();
});
