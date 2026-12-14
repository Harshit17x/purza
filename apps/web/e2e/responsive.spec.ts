import { expect, test, type Page } from "@playwright/test";

// Include children because the document can clip an over-wide card without a page scrollbar.
async function fits(page: Page) {
  const issues = await page
    .locator(
      "main, .mast-inner, .player, .form-grid, .register-row, .work .panel, .feed-stats, .kpi-box, .room-requests ul, .room-offers, .feed-columns>section, .geo-switch, .directory-filters, .org-card, .room-detail, .assembly-tools",
    )
    .evaluateAll((elements) =>
      elements
        .filter(
          (el) =>
            el.clientWidth &&
            (el.scrollWidth > el.clientWidth + 2 ||
              el.getBoundingClientRect().right > window.innerWidth + 2 ||
              el.getBoundingClientRect().left < -2),
        )
        .map((el) => [el.className, el.clientWidth, el.scrollWidth]),
    );
  expect(issues).toEqual([]);
}

const db = process.env.NEXT_PUBLIC_USE_MOCKS !== "1";
const tileTest = process.env.NEXT_PUBLIC_MAP_TILES_KEY === "purza-test-tiles";
const widths = [320, 360, 390, 768, 1024, 1280];

test("responsive public pages", async ({ page }, info) => {
  test.setTimeout(155000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const [route, ready] of [
    ["/", "main .prompt"],
    ["/supplier", ".register-row"],
    ["/buyer", ".form-grid"],
    ["/demo", ".player"],
    ["/about", ".cost-layout"],
    ["/network", ".org-card"],
  ] as const) {
    await page.goto(route);
    await expect(page.locator(ready).first()).toBeVisible();
    if (route === "/supplier") await page.locator("details summary").click();
    if (route === "/about") {
      for (const input of await page.getByRole("slider").all()) await input.press("End");
    }
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      await fits(page);
      if (width === 390 && ["/supplier", "/demo", "/network"].includes(route))
        await page.screenshot({
          path: info.outputPath(route.slice(1) + ".png"),
          animations: "disabled",
          fullPage: route !== "/network",
        });
    }
  }
  expect(errors).toEqual([]);
});

test("narrow operator view switches requests, offers, map and shops", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/control-room?request=req_hingna_001");
  await expect(page.locator(".room-detail")).toBeVisible();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    if (width <= 820) {
      await expect(page.locator(".request-picker select")).toBeVisible();
      if (width <= 600) {
        const toggle = page.locator(".metrics-toggle");
        await toggle.click();
        await expect(page.locator(".kpi-grid")).toBeVisible();
        await fits(page);
        await toggle.click();
        await expect(page.locator(".kpi-grid")).toBeHidden();
      }
      for (const i of [0, 2, 1]) {
        await page.locator(".room-switch button").nth(i).click();
        await expect(page.locator([".offer-block", ".room-map", ".lead-block"][i]!)).toBeVisible();
        await fits(page);
        if (width === 390)
          await page.screenshot({
            path: info.outputPath("room-" + i + ".png"),
            animations: "disabled",
            fullPage: true,
          });
      }
    }
    await fits(page);
    if (width === 1280)
      await page.screenshot({
        path: info.outputPath("operator.png"),
        animations: "disabled",
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 360, height: 800 });
  const picker = page.locator(".request-picker select");
  const option = await picker.locator("option").first().getAttribute("value");
  await picker.selectOption(option!);
  await expect(page).toHaveURL(new RegExp("request=" + option));
});

test("phone chat, labelled pins and contacted shops match", async ({ page }, info) => {
  test.skip(!db, "Database build only");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/live?request=req_hingna_001");
  const pins = page.locator(".diagram-pin");
  await expect(pins.first()).toBeVisible();
  const count = await pins.count();
  for (const width of widths) {
    await page.setViewportSize({ width, height: 844 });
    if (width <= 1080) {
      for (const i of [0, 2, 1]) {
        await page.locator(".feed-switch button").nth(i).click();
        await expect(
          page.locator([".conversation", ".feed-map", ".shop-conversations"][i]!),
        ).toBeVisible();
        await fits(page);
        if (width === 390)
          await page.screenshot({
            path: info.outputPath("live-" + i + ".png"),
            animations: "disabled",
            fullPage: i !== 2,
          });
      }
    }
    await fits(page);
    if (width === 1280)
      await page.screenshot({
        path: info.outputPath("live.png"),
        animations: "disabled",
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByRole("button", { name: /^List / }).click();
  await expect(page.locator(".contact-list li")).toHaveCount(count);
  await page.locator(".contact-list button").first().click();
  await expect(page.locator(".pin-info")).toContainText("Shop A");
  await expect(page.locator(".diagram")).toBeVisible();
});

test("directory filters, optional local distance and reset", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 21.101, longitude: 78.96 });
  await page.goto("/network");
  await expect(page.locator(".org-card")).toHaveCount(40);
  await page.getByLabel("All areas").selectOption("hingna_midc");
  await page.getByLabel("All types").selectOption("dealer");
  await page.getByLabel("All parts").selectOption("v_belt");
  await expect(page.locator(".org-card").first()).toContainText("Hingna");
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.locator(".org-card").first()).toContainText(/\d (?:km|m)/);
  await page.getByRole("button", { name: "Clear location" }).click();
  await page.getByRole("searchbox").fill("no-such-place");
  await expect(page.getByText(/No matches/)).toBeVisible();
  await page.getByRole("button", { name: /^Clear/ }).click();
  await expect(page.locator(".org-card")).toHaveCount(40);
});

test("MapTiler test tiles and failure recovery", async ({ page }) => {
  test.skip(!tileTest || !db, "Run with a dedicated synthetic tile key in DB mode");
  let failed = false,
    tiles = 0;
  await page.route("https://api.maptiler.com/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.startsWith("/maps/")) {
      expect(url.searchParams.get("key")).toBe("purza-test-tiles");
      tiles++;
      if (failed) return route.fulfill({ status: 403 });
    }
    await route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#f6f5f3"/></svg>',
    });
  });
  await page.goto("/network");
  await expect(page.locator(".leaflet-tile-loaded").first()).toBeAttached();
  expect(tiles).toBeGreaterThan(0);
  await expect(page.locator(".purza-marker")).toHaveCount(40);
  await page.locator(".org-card").first().click();
  await expect(page.locator(".pin-info")).toContainText("Factory 01");
  await page.getByRole("button", { name: "Show all locations" }).click();
  await page.goto("/live?request=req_hingna_001");
  await expect(page.locator(".purza-marker").first()).toBeAttached();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /^List / }).click();
  await page.locator(".contact-list button").first().click();
  await expect(page.locator(".map-pin.active")).toBeVisible();
  await fits(page);
  failed = true;
  await page.goto("/control-room?request=req_hingna_001");
  await expect(page.locator(".room-map .street-canvas")).toBeAttached();
  await expect(page.locator(".room-map")).toBeHidden();
  await page.locator(".room-switch button").nth(1).click();
  await expect(page.locator(".street-error")).toBeVisible();
  await expect(page.locator(".diagram-pin").first()).toBeVisible();
  failed = false;
  await page.locator(".street-error button").click();
  await expect(page.locator(".leaflet-tile-loaded").first()).toBeAttached();
});
