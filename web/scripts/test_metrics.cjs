/* eslint-disable @typescript-eslint/no-require-imports -- CommonJS harness loads transpiled TypeScript without an extra test dependency. */
// Execute pure TypeScript with the existing compiler and Node assertions.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const resolve = Module._resolveFilename;
Module._resolveFilename = function(name, ...args) {
  return resolve.call(this, name.startsWith("@/") ? path.join(__dirname, "../src", name.slice(2)) : name, ...args);
};
require.extensions[".ts"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}
}).outputText, filename);
const { shiftMonths } = require("../src/lib/periods.ts");
const { getCpiOverviewMetrics, kpiSparkSeries } = require("../src/lib/cpiMetrics.ts");
const { latestYoy, divisionYoys, sharesFromAmounts, buildPersonalIndexSeries } = require("../src/lib/personalInflation.ts");
const { DIVISION_KEYS } = require("../src/lib/commodities.ts");
assert.equal(shiftMonths("2026-01", -1), "2025-12");
assert.equal(shiftMonths("2026-01", -13), "2024-12");
const detail = [
  {date:"2024-12", PHILIPPINES:100}, {date:"2025-01", PHILIPPINES:100},
  {date:"2025-12", PHILIPPINES:110}, {date:"2026-01", PHILIPPINES:120}
];
const m = getCpiOverviewMetrics(detail, []);
assert.equal(m.yoy.percent, 20);
assert.equal(m.yoyPrevious.percent, 10);
assert.equal(m.momDate, "2025-12");
const gap = getCpiOverviewMetrics(detail.filter(r => r.date !== "2025-12"), []);
assert.equal(gap.mom, null);
assert.equal(gap.yoy.percent, 20);
assert.equal(kpiSparkSeries(detail, []).yoy.at(-1), 20);
assert.equal(getCpiOverviewMetrics([{date:"2025-01", PHILIPPINES:0}, detail.at(-1)], []).yoy, null);
assert.equal(getCpiOverviewMetrics([], []).latestDate, null);
assert.equal(getCpiOverviewMetrics(detail, [], "2020-01").yoy, null);
const series = detail.map(r => ({date:r.date, personal:r.PHILIPPINES, official:r.PHILIPPINES}));
assert.equal(latestYoy(series, "personal").change.percent, 20);
assert.equal(latestYoy(series.filter(r => r.date !== "2025-01"), "personal"), null);
const food = DIVISION_KEYS[0];
const rows = detail.map(r => ({date:r.date, geolocation_name:"PHILIPPINES", "0 - ALL ITEMS":r.PHILIPPINES, [food]:r.PHILIPPINES}));
assert.equal(divisionYoys(rows).yoy[food], 20);
assert.equal(sharesFromAmounts({}), null);
const shares = sharesFromAmounts({[food]:100});
assert.equal(shares[food], 100);
assert.equal(buildPersonalIndexSeries(rows, shares).at(-1).personal, 120);
const {packCommodityData, unpackCommodityData} = require("../src/lib/commodityPayload.ts");
const actual = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/data/ph_commodity.json"), "utf8"));
assert.deepEqual(unpackCommodityData(packCommodityData(actual)), actual);
assert.ok(JSON.stringify(packCommodityData(actual)).length < JSON.stringify(actual).length / 2);
assert.deepEqual(unpackCommodityData(packCommodityData([])), []);
console.log("PASS: calendar gaps, previous YoY, zero baselines, empty data, calculator basket");

// The server-rendered hero must explain missing comparisons, never invent zero.
require.extensions[".tsx"] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX}
}).outputText, filename);
const React = require("react");
const {renderToStaticMarkup} = require("react-dom/server");
const Hero = require("../src/components/Hero.tsx").default;
const hero = props => renderToStaticMarkup(React.createElement(Hero, props));
for (const yoyPercent of [null, NaN]) {
  const markup = hero({latestPeriod:"2026-10",yoyPercent,yoyReferencePeriod:null});
  assert.ok(markup.includes("Annual comparison unavailable"));
  assert.ok(!markup.includes("0.0%") && !markup.includes("NaN"));
}
assert.ok(hero({latestPeriod:"2026-10",yoyPercent:-2,yoyReferencePeriod:"2025-10"}).includes("₱980"));
assert.ok(hero({latestPeriod:"2026-10",yoyPercent:0,yoyReferencePeriod:"2025-10"}).includes("0.0%"));
console.log("PASS: hero missing, negative, and zero comparisons");

// --- Hero point-cloud map: sampling, motion math, idle machine ----------
const { projectRegions } = require("../src/lib/regionProjection.ts");
const {
  sampleRegionDots, parsePath, pointInRings, ringsArea, mulberry32,
} = require("../src/lib/dotSampling.ts");
const {
  waveOffset, WAVE_MAX_OFFSET, createRipple, stepRipple, rippleOffset,
  RIPPLE_MAX_OFFSET, clientToViewBox,
  shouldAnimate, isPointerActive, IDLE_DELAY_MS,
} = require("../src/lib/mapMotion.ts");
const { computeViewTransform } = require("../src/lib/pointCloudCanvas.ts");

// Seeded RNG is stable and stays in [0, 1).
const rngA = mulberry32(42);
const rngB = mulberry32(42);
assert.equal(rngA(), rngB());
assert.ok(rngA() >= 0 && rngA() < 1);

// Path parsing: geoPath output uses M/L/Z; containment uses even-odd so
// holes and disjoint island subpaths resolve correctly.
const squareWithHole = parsePath("M0 0L10 0L10 10L0 10Z M2 2L8 2L8 8L2 8Z");
assert.equal(pointInRings(5, 5, squareWithHole), false); // inside the hole
assert.equal(pointInRings(1, 1, squareWithHole), true);  // inside the ring
assert.equal(pointInRings(20, 20, squareWithHole), false);
assert.ok(ringsArea(squareWithHole) > 0);

// Sampling on the real projected geometries: deterministic, every zone
// present, per-region floor respected, edge flags exist near boundaries.
const geojson = JSON.parse(fs.readFileSync(path.join(__dirname, "../public/data/ph_regions.json"), "utf8"));
const mapFeatures = projectRegions(geojson, 680, 480, 12);
assert.equal(mapFeatures.length, 18);
const smallBudget = { budget: 1200, floor: 30 };
const dotsA = sampleRegionDots(mapFeatures, smallBudget);
const dotsB = sampleRegionDots(mapFeatures, smallBudget);
assert.deepEqual(dotsA, dotsB); // deterministic across runs
const byZone = new Map();
for (const dot of dotsA) {
  byZone.set(dot.zone_id, (byZone.get(dot.zone_id) ?? 0) + 1);
  assert.ok(dot.x >= 0 && dot.x <= 680 && dot.y >= 0 && dot.y <= 480);
}
assert.equal(byZone.size, 18);
for (const feature of mapFeatures) {
  assert.ok((byZone.get(feature.zone_id) ?? 0) >= 30, `${feature.zone_id} below floor`);
}
assert.ok(dotsA.some((dot) => dot.edge) && dotsA.some((dot) => !dot.edge));
// Every dot stays inside its own region's geometry.
const ringsByZone = new Map(mapFeatures.map((f) => [f.zone_id, parsePath(f.path)]));
for (const dot of dotsA) {
  assert.ok(pointInRings(dot.x, dot.y, ringsByZone.get(dot.zone_id)), `${dot.zone_id} dot outside region`);
}
// A different seed must produce a different cloud.
assert.notDeepEqual(sampleRegionDots(mapFeatures, { ...smallBudget, seed: 99 }), dotsA);

// Wave offsets stay inside the legibility bound at any speed.
for (const [x, y, t, s] of [[100, 100, 0, 1], [340, 240, 12.5, 2.5], [0, 0, 99, 0.1]]) {
  const w = waveOffset(x, y, t, s);
  assert.ok(Math.abs(w.dx) <= WAVE_MAX_OFFSET + 1e-9);
  assert.ok(Math.abs(w.dy) <= WAVE_MAX_OFFSET + 1e-9);
}

// Ripple: gaussian pull is bounded, springs back to rest, and disabled
// ripple never displaces.
const ripple = createRipple();
stepRipple(ripple, { x: 340, y: 240, active: true }, 1 / 60, true);
const near = rippleOffset(345, 242, ripple);
const far = rippleOffset(600, 400, ripple);
assert.ok(Math.hypot(near.dx, near.dy) <= RIPPLE_MAX_OFFSET + 1e-9);
assert.equal(far.dx, 0);
assert.equal(far.dy, 0);
const settle = createRipple();
stepRipple(settle, { x: 340, y: 240, active: true }, 1 / 60, true);
for (let i = 0; i < 120; i += 1) stepRipple(settle, null, 1 / 60, true);
assert.ok(Math.abs(settle.amp) < 0.01, `ripple did not settle: ${settle.amp}`);
assert.equal(rippleOffset(340, 240, settle).dx, 0);
const disabled = createRipple();
stepRipple(disabled, { x: 340, y: 240, active: true }, 1 / 60, false);
assert.equal(disabled.hasPointer, false);
assert.equal(disabled.amp, 0);

// clientToViewBox mirrors preserveAspectRatio="xMidYMid meet".
const rect = { left: 100, top: 50, width: 680, height: 480 };
const center = clientToViewBox(440, 290, rect);
assert.ok(Math.abs(center.x - 340) < 1e-9 && Math.abs(center.y - 240) < 1e-9);
assert.equal(center.inside, true);
// Horizontal letterbox: the drawn 680-wide map is centered in 800px, so
// client x=770 lands past the viewBox edge even though y is mid-map.
const letterboxed = clientToViewBox(770, 240, { left: 0, top: 0, width: 800, height: 480 });
assert.equal(letterboxed.inside, false);
// Vertical letterbox: 680×600 box centers a 480-tall map with 60px gaps.
const above = clientToViewBox(340, 30, { left: 0, top: 0, width: 680, height: 600 });
assert.equal(above.inside, false);
const inMap = clientToViewBox(340, 60 + 240, { left: 0, top: 0, width: 680, height: 600 });
assert.equal(inMap.inside, true);

// Idle state machine transitions.
const base = { onscreen: true, visible: true, playing: true, pointerActive: false, tooltipOpen: false };
assert.equal(shouldAnimate(base), true);            // playing
assert.equal(shouldAnimate({ ...base, playing: false }), false); // idle
assert.equal(shouldAnimate({ ...base, playing: false, pointerActive: true }), true);
assert.equal(shouldAnimate({ ...base, playing: false, tooltipOpen: true }), true);
assert.equal(shouldAnimate({ ...base, onscreen: false }), false);
assert.equal(shouldAnimate({ ...base, visible: false }), false);
assert.equal(isPointerActive(1000, 1000 + IDLE_DELAY_MS - 1), true);
assert.equal(isPointerActive(1000, 1000 + IDLE_DELAY_MS + 1), false);

// View transform letterboxes exactly like the SVG meet fit.
const t1 = computeViewTransform(680, 480);
assert.equal(t1.scale, 1);
const t2 = computeViewTransform(800, 480);
assert.ok(Math.abs(t2.offsetX - 60) < 1e-9); // (800-680)/2
console.log("PASS: hero map sampling, motion bounds, ripple spring, idle machine");
