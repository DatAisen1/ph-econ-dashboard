// UI verification: screenshots at multiple viewports + color schemes,
// plus automated mobile checks (no horizontal page scroll, >=44px tap
// targets). Assumes `next build` has already run; starts `next start`.
// Run: node scripts/verify_ui.mjs

import { chromium } from "playwright";
import assert from "node:assert/strict";
import { auditContrast } from "./check_contrast.mjs";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";

const BASE = "http://localhost:3100";
const OUT = "scripts/screenshots";

const VIEWPORTS = [
  { name: "360x740", width: 360, height: 740 },
  { name: "390x844", width: 390, height: 844 },
  { name: "768x1024", width: 768, height: 1024 },
  { name: "1280x800", width: 1280, height: 800 },
];

const PAGES = ["/", "/dashboard", "/compare", "/calculator", "/about"];

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok || res.status < 500) return true;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

async function checkPage(page, url) {
  await page.goto(url, { waitUntil: "networkidle" });
  const result = await page.evaluate(() => {
    const scrollOverflow = document.documentElement.scrollWidth - window.innerWidth;
    // Tap targets: visible interactive controls under 44px on the
    // shorter dimension. Excludes elements inside SVG (map paths are
    // data regions, not chrome) and opt-outs via data-small-ok.
    const interactive = Array.from(
      document.querySelectorAll("button, a, select, input, [role='button']"),
    ).filter((el) => {
      const rect = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      // WCAG 2.2 SC 2.5.8 "Inline" exception: links inside a sentence or
      // block of text are exempt from the 44px minimum - exclude <a>
      // nested in prose containers (paragraph, list item, definition,
      // table cell). Standalone links (nav, inline-block provenance)
      // still get checked.
      const isInlineLink = el.tagName === "A" && el.closest("p, li, dd, td") !== null;
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        !el.closest("svg") &&
        !isInlineLink &&
        el.offsetParent !== null
      );
    });
    const offenders = interactive
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        // 0.5px tolerance: sub-pixel layout can report a legit 44px
        // control as 43.98 without it actually being undersized.
        return Math.min(rect.width, rect.height) < 43.5;
      })
      .map((el) => {
        const r = el.getBoundingClientRect();
        return `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 40)}" ${Math.round(r.width)}x${Math.round(r.height)}`;
      });
    return { scrollOverflow, offenders };
  });
  return result;
}

// Spawn next directly - wrapping in npm.cmd orphans the real server
// process on Windows when killed, which then serves a rebuilt .next
// directory with stale chunks (an unstyled page).
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", "3100"],
  { cwd: process.cwd(), stdio: "ignore" },
);

try {
  const up = await waitForServer(BASE);
  if (!up) {
    console.error("Server did not come up on :3100");
    process.exit(1);
  }
  await mkdir(OUT, { recursive: true });

  const browser = await chromium.launch();
  const runtimeErrors = [];

  // --- screenshots: every page x viewport (light) + 1280 dark ---
  for (const scheme of ["light", "dark"]) {
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        colorScheme: scheme,
      });
      const page = await ctx.newPage();
      page.on("pageerror", (error) => runtimeErrors.push(error.message));
      for (const route of PAGES) {
        const routeName = route === "/" ? "home" : route.slice(1);
        const response = await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
        assert.equal(response.status(), 200, route);
        assert.equal(await page.locator("h1").count(), 1, `${route} has one main heading`);
        if (route === "/dashboard") await page.getByRole("region", {name: "National inflation briefing"}).locator("svg.recharts-surface").waitFor();
        if (route === "/") {
          assert.equal(await page.getByRole("link", {name: "Explore dashboard"}).first().getAttribute("href"), "/dashboard");
        }
        await page.waitForTimeout(400);
        await page.screenshot({
          path: `${OUT}/${routeName}-${vp.name}-${scheme}.png`,
          fullPage: vp.name.startsWith("1280") ? false : true,
        });
      }
      if (vp.width === 1280) {
        const failures = await auditContrast(page);
        assert.deepEqual(failures, [], `${scheme} computed contrast`);
      }
      await ctx.close();
    }
  }

  // --- automated mobile checks ---
  console.log("\n=== MOBILE CHECKS ===");
  let failures = 0;
  for (const vp of VIEWPORTS.filter((v) => v.width <= 768)) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      hasTouch: true,
      isMobile: true,
    });
    const page = await ctx.newPage();
    for (const route of PAGES) {
      const { scrollOverflow, offenders } = await checkPage(page, `${BASE}${route}`);
      const scrollStatus = scrollOverflow <= 0 ? "PASS" : `FAIL (+${scrollOverflow}px)`;
      if (scrollOverflow > 0) failures++;
      console.log(`${route.padEnd(9)} @ ${vp.name}: horizontal scroll ${scrollStatus}`);
      if (offenders.length) {
        failures++;
        console.log(`    tap targets <44px: ${offenders.join(" | ")}`);
      }
    }
    await ctx.close();
  }
  const ctx = await browser.newContext({acceptDownloads: true, reducedMotion: "reduce"});
  const page = await ctx.newPage();
  page.on("pageerror", error => runtimeErrors.push(error.message));
  await page.goto(BASE + "/dashboard", {waitUntil: "networkidle"});
  const period = page.getByRole("combobox", {name: "Select dashboard period"});
  const latest = await period.inputValue();
  await period.selectOption("2025-12");
  assert.equal(await period.inputValue(), "2025-12");
  const geography = page.getByRole("combobox", {name: "Select dashboard geography"});
  const region = await geography.locator("option").nth(1).getAttribute("value");
  await geography.selectOption(region);
  assert.equal(await page.getByRole("combobox", {name: "Select a region to compare"}).inputValue(), region);
  const yoy = page.getByRole("radio", {name: "YoY", exact: true}).first();
  await yoy.click();
  assert.equal(await yoy.getAttribute("aria-checked"), "true");
  await yoy.press("ArrowRight");
  assert.equal(await page.getByRole("radio", {name: "MoM", exact: true}).first().getAttribute("aria-checked"), "true");
  await page.getByRole("button", {name: "Reset filters"}).click();
  assert.equal(await period.inputValue(), latest);
  assert.equal(await geography.inputValue(), "");
  assert.equal(await page.getByRole("radio", {name: "Index", exact: true}).first().getAttribute("aria-checked"), "true");
  await page.goto(`${BASE}/calculator`, {waitUntil: "networkidle"});
  await page.getByRole("spinbutton", {name: "Monthly spending on Food", exact: true}).fill("15000");
  assert.equal(await page.getByRole("spinbutton", {name: "Monthly spending on Food", exact: true}).inputValue(), "15000");
  await page.getByRole("button", {name: "Reset to official basket"}).click();
  assert.notEqual(await page.getByRole("spinbutton", {name: "Monthly spending on Food", exact: true}).inputValue(), "15000");
  for (const label of ["Download CSV", "Download PNG"]) {
    await page.getByRole("button", {name: "Personal inflation chart actions"}).click();
    const download = page.waitForEvent("download");
    await page.getByRole("menuitem", {name: label}).click();
    const file = await download;
    assert.equal(await file.failure(), null);
    assert.ok(file.suggestedFilename().endsWith(label.endsWith("CSV") ? ".csv" : ".png"));
  }
  assert.deepEqual(runtimeErrors, [], "browser runtime errors");
  console.log("PASS: global filters, keyboard metric control, reset, calculator, CSV and PNG downloads");
  await ctx.close();
  await browser.close();
  console.log(failures === 0 ? "ALL CHECKS PASS" : `\n${failures} check(s) failed`);
  process.exitCode = failures === 0 ? 0 : 1;
} finally {
  server.kill();
}
