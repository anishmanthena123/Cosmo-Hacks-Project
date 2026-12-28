import { test, expect } from "@playwright/test";
test.use({ baseURL: "http://127.0.0.1:3148" });
test("samples local video for opt-in analysis and enforces limits", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("Upload Film");
  await page.getByLabel("Local video").setInputFiles("web/drive.mp4");
  await click("Upload film");
  await click("Analyze next 12 seconds");
  await expect(
    page.getByText("No plays detected in this selection."),
  ).toBeVisible({ timeout: 15000 });
  await click("AI Coach");
  await page
    .getByPlaceholder("Show every pick-and-roll")
    .fill("What should I study?");
  await click("Ask coach");
  await expect(page.getByText("Fixture coach response")).toBeVisible();
  const options = {
    headers: { "X-Cosmo": "1" },
    data: { url: "https://example.org" },
  };
  expect((await request.post("/api/ai", { data: {} })).status()).toBe(403);
  expect((await request.post("/api/ai", options)).status()).toBe(400);
  let status = 0;
  for (let i = 0; i < 26 && status !== 429; i++)
    status = (await request.post("/api/ai", options)).status();
  expect(status).toBe(429);
});
