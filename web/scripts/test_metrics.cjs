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
