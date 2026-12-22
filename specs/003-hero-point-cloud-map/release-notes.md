# Release notes — dotted point-cloud map of the Philippines

Feature: `specs/003-hero-point-cloud-map/` (spec, plan, design, tasks, verification all present).
Prepared by `devops_sre`. Status: **release-ready pending user approval to merge/deploy. No deployment is performed by this document.**

## 1. What changed (user-facing)

The landing hero's decorative dotted-region SVG was replaced by a real **canvas-rendered point cloud** of the Philippine archipelago:

- Dot positions are sampled deterministically from the actual `projectRegions()` projections of `web/public/data/ph_regions.json` — the archipelago silhouette and all 18 PSA regions read as a map. Interior vs. coastline dots differ in size/brightness.
- The map gently waves (layered low-amplitude trig offsets) and tilts with the pointer; hovering near the cursor produces a local ripple/dimple that springs back. Dots never leave their region.
- Each of the 18 regions remains an individually selectable link (transparent SVG hit layer over the canvas, aligned across resize and tilt). Tooltip still shows region name, latest YoY CPI, observation dates, and the "unavailable" state — all values from the existing `ph_detail` snapshot.

## 2. Notable behavior changes

- **Touch two-tap flow**: on coarse-pointer devices, first tap shows the region tooltip with a "Tap again to open this region" hint; a second tap on the same region (within ~4 s) opens `/dashboard?region=<name>`. Tapping elsewhere, a different region, or waiting clears/retargets. Mouse click, Enter, and Space still navigate directly — no change for keyboard/mouse users.
- **Collapsed controls**: the hero "Map motion" panel now starts collapsed (`aria-expanded=false`); expanding reveals Play/Pause, Speed, Parallax, Ripple toggle (new, default on), and Reset. While collapsed the panel computes `visibility:hidden` and is removed from the tab order (fixes F3).
- **Reduced motion**: under `prefers-reduced-motion: reduce` the map renders a single static frame — **no wave, no parallax tilt, no ripple**. This tightens the previous behavior, which kept pointer parallax under reduced motion.
- **Idle loop pause**: the rAF loop now stops ~4 s after the last pointer/keyboard activity when the pointer is outside the map and no tooltip is open; it also pauses offscreen and when the tab is hidden. Verified: writes drop to 0/s after idle expiry and resume on re-entry.
- **Mobile reachability fix**: hero copy (`.landing-intro`) is now `pointer-events:none` with links re-enabled, so taps pass through the copy to reach regions at mobile widths (was 0/18 reachable at 390×844).
- **UX-CONTRACT.md amended** (line ~18): documents first-tap=details / second-tap=navigate on touch, direct navigation for click/Enter/Space, and the reduced-motion static behavior. Approved per the flagged contract-change gate.

## 3. Files changed

- New: `web/src/components/DottedMapArtwork.tsx` (canvas + SVG hit layer + controls), `web/src/lib/dotSampling.ts`, `web/src/lib/mapMotion.ts`, `web/src/lib/pointCloudCanvas.ts`, `web/scripts/verify_hero_map.mjs`.
- Modified: `web/src/app/globals.css` (tilt wrapper, canvas sizing, hidden-controls visibility, 44px controls toggle), `web/scripts/test_metrics.cjs` (new hero map sampling/motion/idle tests), `UX-CONTRACT.md`.
- Working tree also carries unrelated in-flight changes from earlier work; the release commit should include only the feature files listed above plus spec artifacts.

## 4. Verification evidence

All commands run from `web/` against the production build (`next build` + `next start` on :3100). Full detail in `specs/003-hero-point-cloud-map/verification.md`.

| Check | Result |
|---|---|
| `npm test` | PASS — incl. new `hero map sampling, motion bounds, ripple spring, idle machine` and `hero missing, negative, and zero comparisons` |
| `npm run lint` | PASS — clean |
| `npm run typecheck` | PASS — `tsc --noEmit` clean |
| `npm run build` | PASS — Next.js 16.3.5 (Turbopack), 9/9 static routes |
| `npm run check:design` | PASS — palette/dark mode OK |
| `npm run verify:ui` | PASS — all pages × 4 viewports × 2 themes (initially failed on collapsed-controls tap targets; fixed via `visibility:hidden`, re-verified) |
| `node scripts/verify_hero_map.mjs` | **PASS — 49/49**: 18 focusable region links, canvas drew ~12.8k dots, hover tooltip + click/Enter/Space deep links, collapsed controls + Ripple switch, reduced-motion static frame (byte-identical canvas), real-mobile 390×844 two-tap (18/18 regions reachable), canvas-fallback path (SVG patterns) when `getContext("2d")` returns null |
| Idle/offscreen instrumentation | PASS — `--map-*` writes drop ~84/s → 0/s ~2 s after idle expiry; offscreen/hidden pause verified |

CI coverage note: `.github/workflows/ci.yml` `web` job runs `check:design`, `test`, `lint`, `build`, `typecheck`, `verify:premium` — it does **not** run `verify:ui` or `verify_hero_map.mjs`. Consider adding `npm run verify:ui` (and optionally the hero script) to CI; flagged as an open item, not done here.

## 5. Release checklist

### Pre-merge (local, already evidenced)

- [x] All checks in §4 green on the final changeset.
- [ ] Commit only the feature files; do not sweep in unrelated modified files (`calculator/page.tsx`, `PhZoneMap.tsx`, `verify_premium.mjs`, etc.) unless they are part of this feature.
- [ ] User approval obtained before committing/pushing/merging (AGENTS.md approval boundary).

### Post-merge verification

- [ ] CI `web` job green on the merge commit (it exercises a subset of local checks — see §4 note).
- [ ] On the deployed/staging URL: open `/`, confirm the canvas map renders (not the SVG-pattern fallback), hover a region for the tooltip, click through to `/dashboard?region=...`, test the two-tap flow on a touch device/emulator, and check reduced-motion via OS setting.
- [ ] Spot-check `web/scripts/screenshots/hero-map-003-*.png` for map legibility (dots forming the archipelago) — final judgment is visual; automated checks confirm dots are drawn and regions are hit-testable.

### Rollback plan

Deployment mechanics are **not yet decided** (AGENTS.md: "Hosting is not decided"; `.gitignore` contains `web/.vercel/` suggesting a possible Vercel target but no workflow or docs confirm it). This is a Next.js 16 app that builds 9 static routes and serves via `next start`; the committed `web/public/data/*.json` snapshots mean there is no runtime API dependency to roll back.

- **Standard path**: revert the feature merge commit (`git revert <merge-sha>`) and redeploy the previous build/snapshot. Because the feature touches only `web/` frontend files (no data, pipeline, or contract changes), a revert is self-contained and requires no data or warehouse rollback.
- **If hosted on Vercel/Netlify-style preview**: redeploy the previous deployment from the hosting dashboard, or push the revert commit — both restore the prior snapshot.
- **Local/`next start` hosting**: redeploy the previous `.next` build or rebuild from the reverted tree.
- No migration, data export, or external state is involved; offline-loaded snapshots are unaffected.

## 6. Outstanding risks

From `verification.md` findings F1–F4 (all resolved in round 1) and remaining observations:

- **F4 residual (LOW, non-blocking)**: freezing drift while a two-tap is armed does not snap existing tilt — residual tilt eases to rest for ~1 s, so an automated same-coordinate retap inside that window can miss. Real users aim at the visibly-moving region; impact minimal. Watch for touch-tap miss reports on small regions (NCR hit area ≈12×24 px at 1440×900).
- **Canvas fallback is static-only**: browsers without 2D canvas context get the pre-feature SVG-pattern painting — functional (links, tooltip) but no wave/ripple. Acceptable degradation; verify it still reads well if the fallback is ever exercised.
- **Sampling cost**: deterministic sampling runs once per mount (~300–400 ms per plan/design notes) on the hero — watch for slow first paint on low-end mobile; dots budget caps at ~5.2k and scales down on small viewports.
- **Reduced-motion tightening**: parallax is now fully disabled under reduced motion (previously pointer parallax remained). Users who relied on tilt lose it — intended per planner decision, but a behavior change worth noting in support.
- **Idle timer edge**: loop stops 4 s after last activity with pointer outside + no tooltip; if the idle watchdog misfires it only affects animation, never interaction. No user-visible artifact expected.
- **CI gap**: `verify:ui` and `verify_hero_map.mjs` are not in CI — regressions in the hero map would only be caught locally. Recommend adding before or shortly after merge.
- **Unverified live "unavailable" tooltip**: all 18 live regions currently have computable YoY, so the unavailable state was verified only via unit test + code inspection, not a live tooltip.

## 7. Monitoring expectations

This is a **static/fully client-side site** — no runtime telemetry exists or is added:

- **Cannot monitor**: no server-side error reporting, no analytics, no performance budgets in CI beyond build time. Client-side JS errors on the deployed site are invisible to the team unless users report them.
- **Can monitor**: CI status on push/PR; hosting-provider uptime and 5xx (if the host provides it); the committed JSON snapshot freshness via the daily `dagster-daily.yml` workflow.
- **Primary guard**: `verify:ui` + `verify_hero_map.mjs` are the functional safety net — run locally before merge and after any future hero changes. Consider wiring them into CI (see §4 note).
- **Post-deploy smoke**: manual check of `/` (map renders, tooltip, region deep-link, two-tap on touch, reduced-motion static frame) is the only runtime verification available.

## 8. Dependency upgrades

**None proposed.** The feature added no dependencies and required none. No approval needed.
