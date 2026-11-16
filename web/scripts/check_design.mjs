import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const root = new URL("../../", import.meta.url);
const design = readFileSync(new URL("DESIGN.md", root), "utf8");
const tokens = JSON.parse(design.split("---")[1]);
const manifest = JSON.parse(readFileSync(new URL("premium-ui.json", root), "utf8"));
const css = readFileSync(new URL("web/src/app/globals.css", root), "utf8");
const light = css.match(/:root\s*\{([^}]+)\}/)[1];
const dark = css.match(/:root\[data-theme="dark"\]\s*\{([^}]+)\}/)[1];
const auto = css.match(/:root:not\(\[data-theme="light"\]\):not\(\[data-theme="dark"\]\)\s*\{([^}]+)\}/)[1];
for (const [theme, block] of [["light", light], ["dark", dark]]) {
  for (const [role, variable] of Object.entries(manifest.tokenMapping)) {
    const value = block.match(new RegExp(`--${variable}:\\s*(#[0-9a-fA-F]+)`))[1];
    assert.equal(tokens.colors[`${role}-${theme}`].toLowerCase(), value.toLowerCase(), `${role}-${theme}`);
    if (theme === "dark") assert.ok(auto.includes(`--${variable}: ${value}`), `automatic dark ${role}`);
  }
}
for (const group of ["colors", "typography", "rounded", "spacing", "components"]) assert.ok(Object.keys(tokens[group]).length, group);
for (const token of Object.values(tokens.typography)) assert.equal(typeof token.fontFamily, "string");
console.log("PASS: design context structure and all runtime palette mappings, including automatic dark mode");
