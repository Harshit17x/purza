import { test, expect } from "@playwright/test";

test("mobile search and complete supplier-to-buyer cycle", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const title = await page.locator("h1").boundingBox();
  const art = await page.locator("canvas").boundingBox();
  expect(art!.y).toBeGreaterThan(title!.y + title!.height);
  await page.getByRole("button", { name: /^2RS:/ }).click();
  await expect(page.getByText(/Matched · 6205-2RS/)).toBeVisible();
  await page.goto("/supplier");
  const publish = page.getByRole("button", { name: /Publish stock/ });
  await expect(publish).toBeDisabled();
  await page.getByLabel("Qty 1", { exact: true }).fill("4");
  await publish.click();
  await page.getByRole("link", { name: /Continue as buyer/ }).click();
  await page.getByRole("button", { name: "Ask nearby shops" }).click();
  await expect(page.getByRole("link", { name: /Respond as supplier/ })).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: /Respond as supplier/ }).click();
  await page.getByRole("button", { name: "Send quote" }).click();
  await expect(page.getByText(/Quote sent/)).toBeVisible();
  await page.getByRole("link", { name: /View as buyer/ }).click();
  await expect(page.getByRole("button", { name: "Reserve · ₹730" })).toBeDisabled();
  await page.getByRole("button", { name: "Reserve · ₹840" }).click();
  const code = await page.locator("output").innerText();
  await page.getByRole("link", { name: /Verify as supplier/ }).click();
  await page.getByRole("textbox", { name: /six-digit code/ }).fill(code);
  await page.getByRole("button", { name: "Confirm handover" }).click();
  await expect(page.getByText("Remaining stock · 2")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Remaining stock · 2")).toBeVisible();
  await page.getByRole("button", { name: "Next highlight" }).click();
  await expect(page.getByText("2 × ₹420", { exact: true })).toBeVisible();
});

test("self-contained replay finishes twice", async ({ page }) => {
  await page.goto("/demo");
  await page.getByLabel("Playback speed").selectOption("8");
  for (const name of ["Play the demo", "Play again"]) {
    await page.getByRole("button", { name }).click();
    await expect(page.getByText(/Part delivered ·/)).toBeVisible({ timeout: 22000 });
    await expect(page.getByRole("heading", { name: "Offers · 4" })).toBeVisible();
  }
});

test("database acceptance refreshes the pinned feed", async ({ page }) => {
  test.setTimeout(115000);
  test.skip(process.env.NEXT_PUBLIC_USE_MOCKS === "1", "Database job only");
  await page.goto("/live");
  await page.getByRole("button", { name: /Run a simulated/ }).click();
  await expect(page).toHaveURL(/live\?request=req_/);
  const url = page.url();
  await page
    .getByRole("button", { name: /Accept · .*₹840/ })
    .first()
    .click();
  await expect(page.getByText("On the way", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(url);
  await expect(page.getByText("Delivered", { exact: true })).toBeVisible({ timeout: 78000 });
  await page.goto(url.replace("/live?", "/control-room?"));
  await expect(page.locator('li button[aria-current="true"]')).toContainText("Delivered");
  await expect(
    page.locator("section header").getByText("Delivered", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Filter by status").selectOption("done");
  await expect(page.locator('li button[aria-current="true"]')).toContainText("Delivered");
});
