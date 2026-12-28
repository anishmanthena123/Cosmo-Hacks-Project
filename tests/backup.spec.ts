import { test, expect } from "@playwright/test";
test("backup round trip includes local film, private notes and preferences", async ({
  page,
}) => {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await page.goto("/");
  await expect(page.getByText("Your dashboard")).toBeVisible();
  for (const name of ["Sign in", "Create account", "Sign out"])
    await expect(page.getByText(name)).toHaveCount(0);
  await click("Upload Film");
  await page.getByLabel("Local video").setInputFiles("web/drive.mp4");
  await click("Upload film");
  await page.getByPlaceholder("Personal note").fill("Study recovery");
  await click("Bookmark");
  await expect(page.getByText(/Study recovery/)).toBeVisible();
  await click("Profile");
  await page.getByLabel("Full name").fill("Jess");
  await click("Save profile");
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export backup");
  const path = await (await download).path();
  page.on("dialog", (d) => d.accept());
  await click("Clear saved data");
  await expect(page.getByText("Start with a game")).toBeVisible();
  await click("Settings");
  await page.getByLabel("Import backup").setInputFiles(path);
  await expect(page.getByText("Welcome back, Jess")).toBeVisible();
  await page.locator(".film").first().click();
  await expect(page.getByText(/Study recovery/)).toBeVisible();
  await expect
    .poll(() =>
      page.locator("video").evaluate((v) => (v as HTMLVideoElement).duration),
    )
    .toBe(10);
});
