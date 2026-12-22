import assert from "node:assert/strict";

export async function verifyTanawRefinements(page, base) {
  await page.emulateMedia({ forcedColors: "none", reducedMotion: "reduce" });
  for (const route of ["/", "/dashboard", "/compare", "/calculator", "/about"]) {
    await page.goto(`${base}${route}`, { waitUntil: "networkidle" });
    assert.equal(await page.locator("h1").count(), 1, `${route} has one main heading`);
  }

  await page.goto(`${base}/dashboard?period=2025-12&keep=1`, { waitUntil: "networkidle" });
  const snapshot = await page.getByRole("complementary", { name: "Latest national observation" }).innerText();
  await page.getByRole("link", { name: /^Explore the data/ }).click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "dashboard");
  assert.equal(new URL(page.url()).searchParams.get("period"), "2025-12");
  assert.equal(new URL(page.url()).searchParams.get("keep"), "1");
  await page.getByRole("navigation", { name: "On this page" }).getByRole("link", { name: "Categories" }).click();
  assert.equal(await page.evaluate(() => document.activeElement.id), "spending-categories");
  await page.getByRole("button", { name: "Reset filters", exact: true }).click();
  assert.equal(await page.getByRole("complementary", { name: "Latest national observation" }).innerText(), snapshot, "hero stays on the latest national observation");
  const regionButton = page.getByRole("region", { name: "Regional CPI comparison" }).getByRole("button", { name: /Region|National Capital/ }).first();
  await regionButton.focus();
  await page.keyboard.press("Enter");
  assert.equal(await regionButton.getAttribute("aria-pressed"), "true");
  assert.ok(await page.locator('svg [aria-pressed="true"]').count() > 0, "map agrees with keyboard selection");
  await page.getByRole("button", { name: "Reset filters", exact: true }).click();
  assert.equal(await regionButton.getAttribute("aria-pressed"), "false");
  assert.equal(await page.getByRole("link", { name: "Estimate your household inflation", exact: true }).getAttribute("href"), "/calculator");
  const recentChart = page.getByRole("region", {name: "National inflation briefing"});
  assert.ok(await recentChart.getByText("The latest 12 months", {exact:true}).isVisible());
  await recentChart.getByRole("button", {name:"Show full history",exact:true}).click();
  assert.ok(await recentChart.getByText("Full available history", {exact:true}).isVisible());
  await recentChart.getByRole("button", {name:"Show recent months",exact:true}).click();
  const months = await page.getByRole("combobox", { name: "Select dashboard period" }).locator("option").evaluateAll(options => options.map(option => option.value));
  assert.deepEqual(months, [...months].sort().reverse(), "newest observations are first");

  await page.goto(`${base}/calculator`, { waitUntil: "networkidle" });
  const spending = page.getByRole("spinbutton", { name: /^Monthly spending on / });
  const amounts = () => spending.evaluateAll(inputs => inputs.map(input => Number(input.value) || 0));
  await page.getByRole("spinbutton", { name: "Monthly spending on Food", exact: true }).fill("12345");
  const before = await amounts();
  const budget = page.getByRole("spinbutton", { name: "Monthly household spending in pesos" });
  await budget.focus();
  await budget.press("Tab");
  assert.deepEqual(await amounts(), before, "leaving an unchanged budget preserves custom amounts");
  await budget.fill("");
  await budget.pressSequentially("32000");
  assert.deepEqual(await amounts(), before, "typing leaves the basket intact");
  await budget.press("Tab");
  const total = before.reduce((sum, value) => sum + value, 0);
  const scaled = before.map(value => Math.round(value * 32000 / total));
  assert.deepEqual(await amounts(), scaled, "commit rescales the customized proportions once");
  await budget.fill("-10");
  await budget.press("Tab");
  assert.equal(await budget.getAttribute("aria-invalid"), "true");
  assert.ok(await page.getByText("Enter a monthly amount of zero or more.", { exact: true }).isVisible());
  assert.deepEqual(await amounts(), scaled, "invalid spending preserves the last valid basket");
  await budget.fill("0");
  await budget.press("Enter");
  assert.ok(await page.getByText("Enter your spending", { exact: true }).isVisible());
  assert.ok((await amounts()).every(value => value === 0));
  await budget.fill("25000");
  await budget.press("Enter");
  assert.ok(await page.getByText("Your personal inflation", { exact: true }).isVisible());
  assert.equal(await budget.getAttribute("aria-invalid"), null);

  const table = page.getByRole("region", { name: "Monthly household basket" });
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => document.querySelector('[aria-label="Monthly household basket"]').scrollLeft > 0);

  for (const colorScheme of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme });
    for (const width of [320, 640, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + "/dashboard", { waitUntil: "networkidle" });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${width} ${colorScheme} overflow`);
      assert.ok(await page.locator(".observation-example").isVisible(), "basket visible at every width");
      if (width === 320) {
        const observation = await page.locator(".observation").boundingBox();
        const chart = await page.locator(".briefing-chart").boundingBox();
        assert.ok(observation.y + observation.height <= chart.y, "phone explains the basket before the chart");
      }
      await page.screenshot({ path: `scripts/screenshots/tanaw-${width}-${colorScheme}.png` });
    }
  }
  console.log("PASS: heading hierarchy, focusable section links, latest snapshot isolation, newest-first periods, draft budget/rescale/validation/zero/recovery, keyboard basket scroll, 320/640/1440 layouts in both themes");
}
