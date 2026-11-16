/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node benchmark. */
const { createRequire } = require('node:module');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const root = require('node:path').resolve(__dirname, '..');
const { chromium } = createRequire(root + '/package.json')('playwright');
(async () => {
  const server = spawn(process.execPath, [root + '/node_modules/next/dist/bin/next', 'start', '-p', '3101'], {cwd: root, stdio: 'ignore'});
  let browser;
  try {
    for (let i = 0; i < 60; i++) {
      try { if ((await fetch('http://localhost:3101')).ok) break; } catch {}
      await new Promise(r => setTimeout(r, 250));
    }
    browser = await chromium.launch();
    const samples = [];
    for (let i = 0; i < 3; i++) {
      const ctx = await browser.newContext({viewport: {width: 1280, height: 800}});
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto('http://localhost:3101', {waitUntil: 'networkidle'});
      const timing = await page.evaluate(() => {
        const n = performance.getEntriesByType('navigation')[0];
        const resources = performance.getEntriesByType('resource');
        return {domContentLoadedMs: n.domContentLoadedEventEnd, htmlDecodedBytes: n.decodedBodySize,
          scriptDecodedBytes: resources.filter(r => r.initiatorType === 'script').reduce((s,r) => s+r.decodedBodySize,0)};
      });
      const start = Date.now();
      const period = page.getByRole('combobox', {name: 'Select dashboard period'});
      await period.selectOption('2025-12');
      await page.waitForFunction(() => Array.from(document.querySelectorAll('section[aria-label="Latest national CPI indicators"] p')).some(el => el.textContent.includes('Dec 2025')));
      samples.push({...timing, selectionMs: Date.now()-start, errors});
      await ctx.close();
    }
    if (process.argv[2]) fs.writeFileSync(process.argv[2], JSON.stringify(samples, null, 2));
    console.log(JSON.stringify(samples));
  } finally { await browser?.close(); server.kill(); }
})().catch(e => {console.error(e); process.exitCode=1});
