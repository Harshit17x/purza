import { expect, test } from "@playwright/test";

for (const { width, height, lang } of [
  { width: 1366, height: 830, lang: "en" },
  { width: 390, height: 844, lang: "en" },
  { width: 360, height: 800, lang: "mr" },
  { width: 390, height: 844, lang: "hi" },
]) {
  test(`landing and assembly at ${width}px in ${lang}`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(page.getByRole("button", { name: /^2RS:/ })).toBeVisible();
    if (lang !== "en") {
      await page.getByLabel("Language").selectOption(lang);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
    }
    const capture = async (name: string) => {
      await page.screenshot({ path: info.outputPath(name + ".png"), animations: "disabled" });
    };
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".hero-actions")).toBeInViewport({ ratio: 1 });
    await capture("home");
    const title = (await heading.boundingBox())!;
    const machine = (await page.locator("canvas").boundingBox())!;
    if (width < 740) expect(machine.y).toBeGreaterThan(title.y + title.height);
    const toggle = page.locator(".assembly-tools [aria-pressed]");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    if (lang === "en" && width === 1366) {
      await expect(page.getByText("Ball bearing", { exact: true })).toBeVisible();
      await capture("exploded");
    }
    if (lang !== "en") {
      await page.reload();
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
    }
  });
}
