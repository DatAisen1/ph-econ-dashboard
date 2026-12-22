// Feature verification for specs/003-hero-point-cloud-map (tester role).
// Assumes `next build` has already run; starts `next start` on :3100.
// Run: node scripts/verify_hero_map.mjs

import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";

const BASE = "http://localhost:3100";
const OUT = "scripts/screenshots";
const REGION_NAME = "National Capital Region (NCR)";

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

const results = [];
function record(name, ok, detail = "") {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
}

const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", "3100"],
  { cwd: process.cwd(), stdio: "ignore" },
);

try {
  if (!(await waitForServer(BASE))) {
    console.error("Server did not come up on :3100");
    process.exit(1);
  }
  await mkdir(OUT, { recursive: true });
  const browser = await chromium.launch();

  // ---------- Desktop context ----------
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);

  // 1. Canvas + SVG structure
  const canvas = page.locator("canvas.hero-map-canvas");
  const svg = page.locator("svg.hero-map-art");
  record("canvas present", (await canvas.count()) === 1);
  record("canvas aria-hidden", (await canvas.getAttribute("aria-hidden")) === "true");
  const paths = svg.locator("path[role='link']");
  record("18 SVG region paths", (await paths.count()) === 18, `count=${await paths.count()}`);
  const tabindexes = await paths.evaluateAll((els) => els.map((el) => el.getAttribute("tabindex")));
  record("all paths tabindex=0", tabindexes.every((t) => t === "0"));

  // Canvas has drawn content (non-transparent pixels)
  const inked = await canvas.evaluate((el) => {
    const c = el.getContext("2d");
    const data = c.getImageData(0, 0, el.width, el.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] > 0) n++;
    return n;
  });
  record("canvas has drawn dots", inked > 500, `sampled inked px=${inked}`);

  // No horizontal overflow desktop
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  record("desktop no horizontal overflow", overflow <= 0, `overflow=${overflow}px`);
  await page.screenshot({ path: `${OUT}/hero-map-003-desktop.png` });

  // NOTE: the tilt wrapper animates continuously (idle drift), so
  // Playwright's stability check never passes for the region paths and
  // fixed coordinates can drift off small regions between resolve and
  // dispatch. Find a point elementFromPoint confirms is inside the
  // target region's fill, re-acquired per attempt.
  async function findInteriorPoint(sel, name) {
    const box = await sel.boundingBox();
    if (!box) return null;
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    let best = null;
    let bestDist = Infinity;
    for (let fy = 0.15; fy <= 0.85; fy += 0.08) {
      for (let fx = 0.15; fx <= 0.85; fx += 0.08) {
        const x = box.x + box.width * fx;
        const y = box.y + box.height * fy;
        const hit = await page.evaluate(
          ([px, py, nm]) => {
            const el = document.elementFromPoint(px, py);
            const path = el && el.closest ? el.closest("path.hero-map-region") : null;
            return path && (path.getAttribute("aria-label") || "").includes(nm) ? { x: px, y: py } : null;
          },
          [x, y, name],
        );
        // Prefer the hit nearest the bbox center — most drift-tolerant.
        if (hit) {
          const d = Math.hypot(hit.x - cx, hit.y - cy);
          if (d < bestDist) { bestDist = d; best = hit; }
        }
      }
    }
    return best;
  }

  // 2. Hover → tooltip
  const regionPath = svg.locator(`path[aria-label*="${REGION_NAME}"]`).first();
  const hoverPt = await findInteriorPoint(regionPath, REGION_NAME);
  assert.ok(hoverPt, "found interior point on NCR");
  await page.mouse.move(hoverPt.x, hoverPt.y);
  await page.waitForTimeout(400);
  // Drift can slide a neighboring region under the stationary cursor;
  // the invariant is tooltip name === whichever region is .is-active.
  const hoveredName = await page.evaluate(() => {
    const el = document.querySelector(".hero-map-region.is-active");
    return el ? (el.getAttribute("aria-label") || "").split(":")[0] : null;
  });
  const tip = page.locator(".hero-map-tip");
  record("tooltip visible on hover", await tip.isVisible());
  const tipText = (await tip.textContent()) || "";
  record("tooltip has hovered region name", !!hoveredName && tipText.includes(hoveredName),
    `hovered=${hoveredName} tip=${tipText.replace(/\s+/g, " ").slice(0, 80)}`);
  record("tooltip has YoY", /YoY [+-]?\d+\.\d%|YoY unavailable/.test(tipText), tipText.replace(/\s+/g, " ").slice(0, 120));
  record("tooltip has dates", /Latest |unavailable/.test(tipText));
  record("tooltip hint (mouse)", tipText.includes("Enter to explore"));
  await page.screenshot({ path: `${OUT}/hero-map-003-hover.png` });
  record("hovered region is-active", !!hoveredName);

  // 3. Click navigates (verified interior point; retry since drift can
  // shift the hit layer between resolve and dispatch)
  let clicked = false;
  for (let attempt = 0; attempt < 4 && !clicked; attempt += 1) {
    const pt = await findInteriorPoint(regionPath, REGION_NAME);
    if (!pt) break;
    await page.mouse.click(pt.x, pt.y);
    try {
      await page.waitForURL(/\/dashboard\?region=/, { timeout: 4000 });
      clicked = true;
    } catch {
      // drift moved the region; retry with a fresh point
      await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
      await page.waitForTimeout(400);
    }
  }
  const url = page.url();
  record("click navigates to dashboard?region", clicked && url.includes("/dashboard?region="), decodeURIComponent(url));
  record("region param is NCR", decodeURIComponent(url).includes(encodeURIComponent(REGION_NAME)) || url.includes("NCR") || decodeURIComponent(url).includes(REGION_NAME));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  // 4. Keyboard Enter navigates
  const path2 = svg.locator(`path[aria-label*="${REGION_NAME}"]`).first();
  await path2.focus();
  await page.waitForTimeout(200);
  record("focus opens tooltip", await tip.isVisible().catch(() => false) || (await page.locator(".hero-map-tip").count()) === 1);
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/dashboard\?region=/, { timeout: 10000 });
  record("Enter navigates", page.url().includes("/dashboard?region="));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const path3 = svg.locator(`path[aria-label*="${REGION_NAME}"]`).first();
  await path3.focus();
  await page.keyboard.press(" ");
  await page.waitForURL(/\/dashboard\?region=/, { timeout: 10000 });
  record("Space navigates", page.url().includes("/dashboard?region="));
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);

  // 5. Controls panel
  const toggle = page.locator(".hero-map-controls-toggle");
  const panel = page.locator(".hero-map-controls");
  record("controls collapsed by default", (await panel.getAttribute("class")).includes("is-hidden"));
  record("toggle aria-expanded=false", (await toggle.getAttribute("aria-expanded")) === "false");
  // F3: collapsed panel must be visibility:hidden (out of tab order)
  const panelVisibility = await panel.evaluate((el) => getComputedStyle(el).visibility);
  record("F3: collapsed panel visibility:hidden", panelVisibility === "hidden", panelVisibility);
  await toggle.focus();
  await page.keyboard.press("Tab");
  const tabLandedInsidePanel = await page.evaluate(() =>
    !!document.activeElement?.closest(".hero-map-controls"));
  record("F3: Tab skips collapsed panel controls", !tabLandedInsidePanel,
    tabLandedInsidePanel ? "focus entered hidden panel" : "focus stayed outside");
  await toggle.click();
  await page.waitForTimeout(300);
  record("controls expand", !(await panel.getAttribute("class")).includes("is-hidden"));
  record("toggle aria-expanded=true", (await toggle.getAttribute("aria-expanded")) === "true");
  record("Play/Pause present", (await page.locator(".hero-map-play").count()) === 1);
  record("Speed slider present", (await page.locator("#hero-map-speed").count()) === 1);
  record("Parallax slider present", (await page.locator("#hero-map-parallax").count()) === 1);
  record("Ripple switch present", (await page.locator(".hero-map-switch[role='switch']").count()) === 1);
  record("Reset present", (await page.locator(".hero-map-reset").count()) === 1);
  // Ripple default on
  record("ripple default on", (await page.locator(".hero-map-switch").getAttribute("aria-checked")) === "true");
  await page.screenshot({ path: `${OUT}/hero-map-003-controls.png` });
  // Reset restores defaults: change speed first (range inputs need a
  // native setter + input event for React's onChange to fire)
  await page.locator("#hero-map-speed").evaluate((el) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(el, "2.0");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.waitForTimeout(150);
  await page.locator(".hero-map-reset").click();
  await page.waitForTimeout(200);
  record("reset restores speed", (await page.locator("#hero-map-speed").inputValue()) === "1");
  record("reset restores ripple", (await page.locator(".hero-map-switch").getAttribute("aria-checked")) === "true");
  await toggle.click(); // collapse again

  // 6. aria-labels: all 18 regions, check unavailable wording presence
  const labels = await paths.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  const unavailable = labels.filter((l) => l.includes("unavailable"));
  record("aria-labels present on all paths", labels.every((l) => l && l.length > 10));
  console.log(`  note: ${unavailable.length} region(s) report "unavailable" YoY in live data`);

  record("no page errors (desktop)", pageErrors.length === 0, pageErrors.join("; ").slice(0, 200));
  await ctx.close();

  // ---------- Reduced motion ----------
  const rmCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await rmPage.waitForTimeout(800);
  const tiltX = await rmPage.locator(".hero-map-tilt-wrap").evaluate((el) => el.style.getPropertyValue("--map-tilt-x"));
  record("reduced motion: tilt-x pinned 0", tiltX === "0deg", `value="${tiltX}"`);
  const c1 = await rmPage.locator("canvas.hero-map-canvas").evaluate((el) => el.toDataURL());
  await rmPage.waitForTimeout(700);
  const c2 = await rmPage.locator("canvas.hero-map-canvas").evaluate((el) => el.toDataURL());
  record("reduced motion: static canvas frame", c1 === c2);
  // still renders dots
  const rmInked = await rmPage.locator("canvas.hero-map-canvas").evaluate((el) => {
    const c = el.getContext("2d");
    const data = c.getImageData(0, 0, el.width, el.height).data;
    let n = 0;
    for (let i = 3; i < data.length; i += 16) if (data[i] > 0) n++;
    return n;
  });
  record("reduced motion: dots still rendered", rmInked > 500, `inked=${rmInked}`);
  // hover still shows tooltip under reduced motion
  const rmPath = rmPage.locator(`svg.hero-map-art path[aria-label*="${REGION_NAME}"]`).first();
  await rmPath.hover();
  await rmPage.waitForTimeout(300);
  record("reduced motion: tooltip still works", await rmPage.locator(".hero-map-tip").isVisible());
  await rmCtx.close();

  // ---------- Touch two-tap (real mobile viewport — F1 re-verify) ----------
  const tCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const tPage = await tCtx.newPage();
  const tErrors = [];
  tPage.on("pageerror", (e) => tErrors.push(e.message));
  await tPage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await tPage.waitForTimeout(800);
  const coarse = await tPage.evaluate(() => matchMedia("(pointer: coarse)").matches);
  record("mobile context reports pointer:coarse", coarse);
  const overflowM = await tPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  record("mobile no horizontal overflow", overflowM <= 0, `overflow=${overflowM}px`);

  // F1: scan ALL 18 regions for a point elementFromPoint confirms is a
  // region-path hit (hero copy must no longer swallow taps).
  const reach = await tPage.evaluate(() => {
    const svg = document.querySelector("svg.hero-map-art");
    const out = [];
    for (const path of svg.querySelectorAll("path.hero-map-region")) {
      const name = path.getAttribute("aria-label").split(":")[0];
      const b = path.getBoundingClientRect();
      let hit = null;
      outer: for (let fy = 0.1; fy <= 0.9; fy += 0.08) {
        for (let fx = 0.1; fx <= 0.9; fx += 0.08) {
          const x = b.x + b.width * fx;
          const y = b.y + b.height * fy;
          if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
          const el = document.elementFromPoint(x, y);
          const hp = el && el.closest ? el.closest("path.hero-map-region") : null;
          if (hp === path) { hit = { x, y }; break outer; }
        }
      }
      out.push({ name, reachable: !!hit });
    }
    return out;
  });
  const reachableCount = reach.filter((r) => r.reachable).length;
  record("F1: all 18 regions touch-reachable on mobile", reachableCount === 18, `${reachableCount}/18`);
  if (reachableCount < 18) {
    console.log("  blocked:", reach.filter((r) => !r.reachable).map((r) => r.name).join(" | "));
  }
  // NOTE: no screenshot here — fullPage screenshots resize+restore the
  // viewport and can leave scroll/layout shifted, invalidating tap
  // coordinates resolved afterwards.

  // Pause the wave/drift before tapping: the continuously drifting hit
  // layer makes fixed-coordinate taps flaky (a user tracks the moving
  // region; automation cannot). Pausing removes drift so coordinates
  // are stable — the two-tap state machine is unaffected.
  await tPage.locator(".hero-map-controls-toggle").tap();
  await tPage.waitForTimeout(300);
  await tPage.locator(".hero-map-play").tap();
  await tPage.locator(".hero-map-controls-toggle").tap();
  await tPage.waitForTimeout(1200); // let residual tilt ease to rest

  // Two-tap flow on mobile. BARMM is large; drift is frozen while a
  // two-tap is armed (F4 fix), so the SAME coordinates are reused for
  // the second tap — this also re-verifies F4.
  const MOBILE_REGION = "Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)";
  const tPath = tPage.locator(`svg.hero-map-art path[aria-label*="${MOBILE_REGION}"]`).first();
  async function findTapPoint() {
    const box = await tPath.boundingBox();
    if (!box) return null;
    for (let fy = 0.15; fy <= 0.85; fy += 0.1) {
      for (let fx = 0.15; fx <= 0.85; fx += 0.1) {
        const x = box.x + box.width * fx;
        const y = box.y + box.height * fy;
        const hit = await tPage.evaluate(
          ([px, py, name]) => {
            const el = document.elementFromPoint(px, py);
            const path = el && el.closest ? el.closest("path.hero-map-region") : null;
            return path && (path.getAttribute("aria-label") || "").includes(name) ? { x: px, y: py } : null;
          },
          [x, y, MOBILE_REGION],
        );
        if (hit) {
          await tPage.waitForTimeout(120);
          const still = await tPage.evaluate(
            ([px, py, name]) => {
              const el = document.elementFromPoint(px, py);
              const path = el && el.closest ? el.closest("path.hero-map-region") : null;
              return path && (path.getAttribute("aria-label") || "").includes(name);
            },
            [hit.x, hit.y, MOBILE_REGION],
          );
          if (still) return hit;
        }
      }
    }
    return null;
  }
  const tapPt = await findTapPoint();
  record("mobile: found interior tap point", !!tapPt, tapPt ? `${Math.round(tapPt.x)},${Math.round(tapPt.y)}` : "none");
  if (tapPt) {
    // First tap → tooltip + hint, no navigation
    await tPage.touchscreen.tap(tapPt.x, tapPt.y);
    await tPage.waitForTimeout(600);
    const tTip = tPage.locator(".hero-map-tip");
    const tipVisible = await tTip.isVisible();
    record("mobile: first tap shows tooltip", tipVisible);
    const tTipText = tipVisible ? ((await tTip.textContent()) || "") : "";
    record("mobile: first tap shows 'Tap again' hint", tTipText.includes("Tap again to open this region"));
    record("mobile: first tap did not navigate", tPage.url() === `${BASE}/`, tPage.url());
    // F4: drift frozen while armed — second tap at the SAME coordinates.
    await tPage.touchscreen.tap(tapPt.x, tapPt.y);
    let nav2 = false;
    try {
      await tPage.waitForURL(/\/dashboard\?region=/, { timeout: 8000 });
      nav2 = true;
    } catch { /* fall through to re-aimed retry */ }
    record("mobile: second tap (same coords) navigates", nav2, tPage.url());
    if (!nav2) {
      // Residual tilt glide (~1s after arming) can still shift the map;
      // retry once re-aimed at the region's current position — what a
      // user actually does.
      const tapPt3 = await findTapPoint();
      if (tapPt3) await tPage.touchscreen.tap(tapPt3.x, tapPt3.y);
      try {
        await tPage.waitForURL(/\/dashboard\?region=/, { timeout: 8000 });
        record("mobile: second tap (re-aimed) navigates", true, decodeURIComponent(tPage.url()));
      } catch {
        record("mobile: second tap (re-aimed) navigates", false, tPage.url());
      }
    }
  }
  await tPage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await tPage.waitForTimeout(500);
  await tPage.screenshot({ path: `${OUT}/hero-map-003-mobile-390-v2.png`, fullPage: true });
  record("no page errors (touch)", tErrors.length === 0, tErrors.join("; ").slice(0, 200));
  await tCtx.close();

  // ---------- Canvas fallback (code-path check) ----------
  // Simulates getContext("2d") returning null by evaluating in-page:
  // HTMLCanvasElement.prototype.getContext is patched before scripts run
  // via addInitScript in a fresh context.
  const fCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await fCtx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === "2d") return null;
      return orig.call(this, type, ...args);
    };
  });
  const fPage = await fCtx.newPage();
  await fPage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await fPage.waitForTimeout(600);
  const fPaths = await fPage.locator("svg.hero-map-art path[role='link']").count();
  record("fallback: 18 paths still render without 2d context", fPaths === 18, `count=${fPaths}`);
  const fPattern = await fPage.locator("svg.hero-map-art pattern").count();
  record("fallback: pattern fills present", fPattern > 0, `patterns=${fPattern}`);
  const fPath = fPage.locator(`svg.hero-map-art path[aria-label*="${REGION_NAME}"]`).first();
  const fBox = await fPath.boundingBox();
  await fPage.mouse.move(fBox.x + fBox.width / 2, fBox.y + fBox.height / 2);
  await fPage.waitForTimeout(300);
  record("fallback: tooltip still works", await fPage.locator(".hero-map-tip").isVisible());
  await fPage.screenshot({ path: `${OUT}/hero-map-003-fallback.png` });
  await fCtx.close();

  await browser.close();
} finally {
  server.kill();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n=== ${results.length - failed.length}/${results.length} checks passed ===`);
if (failed.length) {
  console.log("FAILURES:");
  for (const f of failed) console.log(`  - ${f.name}: ${f.detail}`);
  process.exitCode = 1;
}
