import assert from "node:assert/strict";
import {spawn, spawnSync} from "node:child_process";
import {mkdir} from "node:fs/promises";
import {chromium} from "playwright";
import {verifyTanawRefinements} from "./verify_tanaw.mjs";

// Keep the established route/theme/mobile checks as the first gate.
const baseline = spawnSync(process.execPath, ["scripts/verify_ui.mjs"], {stdio: "inherit"});
if (baseline.status !== 0) process.exit(baseline.status ?? 1);

const base = "http://localhost:3102";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3102"], {stdio:"ignore"});
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error("Premium verification server exited before startup");
    try { ready = (await fetch(base)).ok; } catch {}
    if (ready) break;
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  assert.ok(ready, "production server ready");
  await mkdir("scripts/screenshots", {recursive:true});
  browser = await chromium.launch();
  const context = await browser.newContext({viewport:{width:390,height:844},reducedMotion:"reduce",acceptDownloads:true});
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(base + "/dashboard", {waitUntil:"networkidle"});
  assert.equal(await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"CPI",exact:true}).getAttribute("aria-current"), "page");
  await page.keyboard.press("Tab");
  assert.ok(await page.getByRole("link",{name:"Skip to content"}).evaluate(el => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main-content");

  const scrollbar = await page.evaluate(() => {
    const region = document.createElement("div");
    region.style.cssText = "height:20px;width:20px;overflow:auto";
    const inner = document.createElement("div"); inner.style.height = "100px"; region.append(inner); document.body.append(region);
    const result = {root:getComputedStyle(document.documentElement).scrollbarColor,plain:getComputedStyle(region).scrollbarColor};
    region.remove(); return result;
  });
  assert.notEqual(scrollbar.root, "auto");
  assert.equal(scrollbar.root, scrollbar.plain);
  const period = page.getByRole("combobox",{name:"Select dashboard period"});
  const latest = await period.inputValue();
  await period.click();
  await page.screenshot({path:"scripts/screenshots/premium-native-period.png"});
  await page.keyboard.press("Escape");
  assert.equal(await period.inputValue(), latest);
  await period.selectOption("2025-12");
  const geo = page.getByRole("combobox",{name:"Select dashboard geography"});
  const firstRegion = await geo.locator("option").nth(1).getAttribute("value");
  await geo.selectOption(firstRegion);
  await page.getByRole("radio",{name:"YoY",exact:true}).first().click();
  let url = new URL(page.url());
  assert.equal(url.searchParams.get("period"), "2025-12");
  assert.equal(url.searchParams.get("region"), firstRegion);
  assert.equal(url.searchParams.get("metric"), "yoy");
  await page.reload({waitUntil:"networkidle"});
  await page.waitForFunction(() => document.querySelector('[aria-label="Select dashboard period"]').value === "2025-12");
  assert.equal(await geo.inputValue(), firstRegion);
  await page.goBack({waitUntil:"networkidle"});
  await page.waitForFunction(() => document.querySelector('[role="radio"]').getAttribute("aria-checked") === "true");
  assert.equal(new URL(page.url()).searchParams.get("metric"), null);
  await page.goto(`${base}/dashboard?period=bad&region=bad&metric=bad&keep=1#main-content`,{waitUntil:"networkidle"});
  assert.equal(await period.inputValue(),latest);
  assert.equal(await geo.inputValue(), "");
  await page.getByRole("button",{name:"Reset filters"}).click();
  url = new URL(page.url());
  assert.equal(url.search, "?keep=1");
  assert.equal(url.hash,"#main-content");

  const regionTable = page.getByRole("region",{name:"Regional CPI comparison"});
  assert.equal(await regionTable.locator("th[aria-sort]").getAttribute("aria-sort"),"descending");
  await page.getByRole("button",{name:"Sort regions by Index, lowest first"}).click();
  assert.equal(await regionTable.locator("th[aria-sort]").getAttribute("aria-sort"),"ascending");
  const categoryTable = page.getByRole("region",{name:"Category comparison table"});
  assert.ok(await categoryTable.evaluate(el => el.scrollWidth > el.clientWidth));
  await categoryTable.focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(() => document.querySelector('[aria-label="Category comparison table"]').scrollLeft > 0);

  await page.getByRole("button", {name: "Show long-term chart", exact: true}).click();
  const actions = page.getByRole("button",{name:"CPI trend chart actions"});
  await actions.focus(); await page.keyboard.press("ArrowDown");
  const menu = page.getByRole("menu",{name:"CPI trend chart actions"});
  assert.ok(await menu.getByRole("menuitem").first().evaluate(el => el === document.activeElement));
  await page.keyboard.press("End");
  assert.ok(await menu.getByRole("menuitem").last().evaluate(el => el === document.activeElement));
  await page.keyboard.press("Home");
  assert.ok(await menu.getByRole("menuitem").first().evaluate(el => el === document.activeElement));
  const bounds = await menu.boundingBox();
  assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= 390);
  await page.keyboard.press("Escape");
  assert.equal(await menu.count(),0);
  assert.ok(await actions.evaluate(el => el === document.activeElement));
  await page.keyboard.press("ArrowUp");
  assert.ok(await menu.getByRole("menuitem").last().evaluate(el => el === document.activeElement));
  await page.keyboard.press("Tab");
  assert.equal(await menu.count(),0);

  await page.goto(`${base}/compare`,{waitUntil:"networkidle"});
  assert.equal(await page.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"Compare",exact:true}).getAttribute("aria-current"),"page");
  for (const country of ["Philippines","Indonesia","Thailand","Vietnam","South Korea"]) {
    await page.getByRole("button",{name:country,exact:true}).click();
  }
  await page.getByText("Choose economies to compare",{exact:true}).waitFor();
  assert.equal(new URL(page.url()).searchParams.get("countries"), "");
  await page.reload({waitUntil:"networkidle"});
  await page.getByText("Choose economies to compare",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Reset filters",exact:true}).last().click();
  await page.waitForFunction(() => !document.body.textContent.includes("Choose economies to compare"));

  await page.goto(`${base}/calculator`,{waitUntil:"networkidle"});
  const food = page.getByRole("spinbutton",{name:"Monthly spending on Food",exact:true});
  await food.fill("14000");
  await context.setOffline(true);
  await food.fill("15000");
  assert.equal(await food.inputValue(),"15000");
  assert.equal(new URL(page.url()).search, "");
  await context.setOffline(false);

  // A real conversion failure must preserve the basket and provide retry.
  await page.evaluate(() => {
    window.__premiumCanvas = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = () => { throw new Error("Simulated image conversion failure"); };
  });
  const personalActions = page.getByRole("button",{name:"Personal inflation chart actions"});
  await personalActions.click();
  await page.getByRole("menuitem",{name:"Download PNG"}).click();
  await page.getByText("Export failed, try again",{exact:true}).waitFor();
  assert.equal(await food.inputValue(),"15000");
  await page.screenshot({path:"scripts/screenshots/premium-export-error.png",fullPage:true});
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toDataURL = window.__premiumCanvas;
    const original = window.fetch;
    window.fetch = async (...args) => {
      if (String(args[0]).startsWith("data:image")) await new Promise(resolve => setTimeout(resolve,1500));
      return original(...args);
    };
  });
  await personalActions.click();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("menuitem",{name:"Download PNG"}).click();
  await page.waitForFunction(() => document.querySelector('[aria-label="Personal inflation chart actions"]').getAttribute("aria-busy") === "true");
  await personalActions.click();
  const exporting = page.getByRole("menuitem",{name:"Exporting..."});
  assert.ok(await exporting.isDisabled());
  await page.screenshot({path:"scripts/screenshots/premium-export-busy.png"});
  assert.equal(await (await downloaded).failure(),null);
  await page.keyboard.press("Escape");
  for (const input of await page.getByRole("spinbutton",{name:/^Monthly spending on /}).all()) await input.fill("0");
  await page.getByText("Enter your spending",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Reset to official basket"}).click();
  await page.getByText("Your personal inflation",{exact:true}).waitFor();
  await page.emulateMedia({forcedColors:"active"});
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollbarColor),"auto");
  await verifyTanawRefinements(page, base);
  assert.deepEqual(errors,[],"uncaught browser errors");
  console.log("PASS: current navigation, skip link, native dropdown, URL reload/Back/reset, table sort/scroll, menu keyboard/focus/bounds, empty comparison, offline editing, PNG busy/failure/retry, forced colors");
} finally {
  await browser?.close();
  server.kill();
}
