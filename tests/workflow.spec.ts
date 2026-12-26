import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
test("private film to scout, card and timed quiz", async ({
  page,
  browser,
}, info) => {
  const email = crypto.randomUUID() + "@example.org",
    password = crypto.randomUUID();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const click = (s: string) => button(s).click();
  const fill = (s: string, v: string) =>
    page.getByLabel(s, { exact: true }).fill(v);
  page.on("pageerror", (e) => console.log(e.message));
  await page.goto("/");
  await page.screenshot({ path: ".data-test/auth.png" });
  await click("Create account");
  await fill("Email address", email);
  await fill("Password", password);
  await click("Continue");
  for (const [k, v] of Object.entries({
    "Full name": "Alex Reed",
    "Your team": "Hawks",
    "Jersey #": "7",
    "Next opponent": "Lions",
  }))
    await fill(k, v);
  await click("Enter dashboard");
  await expect(page.getByText("Welcome back, Alex")).toBeVisible();
  await page.screenshot({ path: ".data-test/home.png" });
  await click("Film Room");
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
  await click("Study Center");
  await click("Flip card");
  await click("Easy");
  await expect(page.getByText("Session complete")).toBeVisible();
  await page.reload();
  await page.locator("aside").getByText("Study Center").click();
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
  const data = await (await page.request.get("/api/data")).json();
  expect(data.attempts).toHaveLength(2);
  const other = await browser.newContext({
    baseURL: info.project.use.baseURL,
    extraHTTPHeaders: { "X-Cosmo": "1" },
  });
  const url = "/api/video/" + data.videos[0].id;
  expect((await other.request.get(url)).status()).toBe(401);
  expect(
    (
      await other.request.post("/api/auth", {
        data: { email: "two" + email, password, setup: data.profile },
      })
    ).ok(),
  ).toBeTruthy();
  expect((await other.request.get(url)).status()).toBe(404);
  expect((await other.request.delete(url)).status()).toBe(404);
  const headers = { "X-Cosmo": "1" };
  await page.request.delete(url, { headers });
  expect(
    (await (await page.request.get("/api/data")).json()).attempts,
  ).toHaveLength(0);
  await page.request.post("/api/logout", { headers });
  expect(
    (
      await page.request.post("/api/auth", {
        headers,
        data: { email, password },
      })
    ).ok(),
  ).toBeTruthy();
  await other.close();
});
