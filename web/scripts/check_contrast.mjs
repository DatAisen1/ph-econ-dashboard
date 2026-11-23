import { pathToFileURL } from "node:url";

export async function auditContrast(page) {
  return page.evaluate(() => {
    const probe = document.createElement("span");
    document.body.append(probe);
    function color(token) {
      probe.style.color = `var(${token})`;
      return getComputedStyle(probe).color.match(/[\d.]+/g).slice(0, 3).map(Number);
    }
    function luminance(rgb) {
      return rgb.map(c => c / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
        .reduce((s, c, i) => s + c * [.2126, .7152, .0722][i], 0);
    }
    const failures = [];
    for (const bg of ["--bg", "--surface", "--surface-2"]) {
      for (const fg of ["--text", "--text-muted", "--blue", "--green", "--red", "--orange", "--action-text"]) {
        const a = luminance(color(fg)), b = luminance(color(bg));
        const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        if (ratio < 4.5) failures.push(`${fg} on ${bg}: ${ratio.toFixed(2)}:1`);
      }
    }
    for (const fg of ["--hero-ink", "--hero-muted"]) {
      const a = luminance(color(fg)), b = luminance(color("--hero-panel"));
      const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      if (ratio < 4.5) failures.push(`${fg} on observation: ${ratio.toFixed(2)}:1`);
    }
    const action = luminance(color("--action")), actionInk = luminance(color("--action-ink"));
    if ((Math.max(action, actionInk) + .05) / (Math.min(action, actionInk) + .05) < 4.5) failures.push("action button contrast");
    probe.remove();
    return failures;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    for (const colorScheme of ["light", "dark"]) {
      const page = await browser.newPage({colorScheme});
      await page.goto(process.env.DASHBOARD_URL ?? "http://localhost:3000");
      const failures = await auditContrast(page);
      console.log(colorScheme, failures.length ? failures : "PASS");
      if (failures.length) process.exitCode = 1;
      await page.close();
    }
  } finally { await browser.close(); }
}
