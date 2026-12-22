# Verification report — 003 hero point-cloud map

Role: `tester`. Date: run against production build (`next build` + `next start` on :3100).
Scope: `specs/003-hero-point-cloud-map/spec.md` acceptance criteria. No application code was changed; no commits made.

## 1. Commands run (from `web/`)

| Command | Result |
|---|---|
| `npm.cmd run test` | **PASS** — `PASS: calendar gaps…`, `PASS: hero missing, negative, and zero comparisons`, `PASS: hero map sampling, motion bounds, ripple spring, idle machine` |
| `npm.cmd run lint` | **PASS** — eslint clean, no output |
| `npm.cmd run typecheck` | **PASS** — `tsc --noEmit` clean |
| `npm.cmd run build` | **PASS** — Next.js 16.3.5 (Turbopack), 9/9 static routes generated |
| `npm.cmd run check:design` | **PASS** — palette mappings + dark mode OK |
| `npm.cmd run verify:ui` | **FAIL — 3 check(s) failed** (see F3). All pages × 4 viewports × 2 schemes screenshotted, contrast audit passed, filter/calculator/download checks passed, no runtime errors. |

`verify:ui` failure detail — `/` at 360x740, 390x844, 768x1024: tap targets <44px inside the **collapsed-by-default** controls panel: `button "Pause" 66x28`, `input 186x2` ×2 (Speed/Parallax sliders), `button "" 34x20` (Ripple switch), `button "Reset" 55x25`. Horizontal scroll PASS everywhere; all other routes PASS.

## 2. Browser verification — `web/scripts/verify_hero_map.mjs` (new tester script)

**47/47 checks passed.** Script spawns `next start -p 3100` itself (same pattern as `verify_ui.mjs`).

Verified on `/` (desktop 1440×900 unless noted):

- Canvas `.hero-map-canvas` present, `aria-hidden="true"`; SVG `.hero-map-art` has exactly **18 `path[role=link][tabindex=0]`**; all `aria-label`s present and well-formed.
- Canvas actually drew dots (~12.8k sampled inked pixels).
- **Hover** NCR → `.hero-map-tip` shows name, `YoY +5.9%`, `Latest Oct 2026 · vs Oct 2025`, hint `Enter to explore this region`; hovered path gets `.is-active`.
- **Click** → `/dashboard?region=National Capital Region (NCR)`; **focus + Enter** and **focus + Space** both navigate.
- **Controls**: panel collapsed by default (`is-hidden`, `aria-expanded=false`); expanding reveals Play/Pause, Speed, Parallax, Ripple switch (`role=switch`, default `aria-checked=true`), Reset. Reset restored speed→1 and ripple→on after changes.
- **Reduced motion** (`reducedMotion: "reduce"`): `--map-tilt-x` pinned `0deg`, canvas `toDataURL()` byte-identical across 700 ms (static frame), dots still rendered, tooltip still works on hover.
- **Touch two-tap** (context `hasTouch`, 1440×900 — see F1 for why not 390×844; `pointer:coarse` media reported `true`): first tap → tooltip + `Tap again to open this region`, **no navigation**; second tap on same region → `/dashboard?region=Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)`.
- **Canvas fallback**: `getContext("2d")` stubbed to `null` via `addInitScript` → 18 paths + 6 `<pattern>` fills render (pre-feature painting), tooltip still works. PASS.
- No `pageerror` in any context. No horizontal overflow at 360/390/768/1440 (also checked via `verify_ui` and dedicated screenshots).
- **Idle/offscreen/hidden**: verified separately — see F2.

### "Unavailable" YoY state

All 18 live regions currently have computable YoY (latest Oct 2026 vs Oct 2025), so no live tooltip shows "unavailable". Coverage: unit test `hero missing, negative, and zero comparisons` PASS in `test_metrics.cjs`; `formatYoy(null)→"unavailable"` and the aria-label path verified by inspection (`DottedMapArtwork.tsx:56-58,460,490`).

## 3. Screenshots (`web/scripts/screenshots/`)

`hero-map-003-desktop.png`, `hero-map-003-hover.png` (tooltip), `hero-map-003-controls.png` (panel open), `hero-map-003-touch.png`, `hero-map-003-fallback.png`, `hero-map-003-mobile-390.png`, `hero-map-003-mobile-360.png`, `hero-map-003-tablet-768.png`. Plus `verify_ui`'s `home-*-light/dark.png` set. Reviewer should eyeball these for map legibility (dots forming the archipelago).

## 4. Findings

### F1 — HIGH: touch cannot reach any region on mobile viewports

At 390×844 (`hasTouch`, `isMobile`), an `elementFromPoint` scan over every one of the 18 region bounding boxes found **0/18 reachable** — the hero copy (`.landing-lead`, `.landing-intro`, `.landing-actions`) overlays the entire centered `.hero-map-tilt-wrap` (map rendered at `opacity:.5` behind copy per the ≤760px rules). Spec AC "Touch: first tap shows the region details/tooltip; second tap opens the dashboard" is unexercisable on phones. The two-tap logic itself passes (verified on a desktop-sized touch context). This looks like a pre-existing layout (faded map behind copy), but the new spec makes touch interaction a requirement — needs a planner decision (e.g., move map below copy on mobile, `pointer-events` pass-through on non-interactive copy, or scope touch support to ≥761px explicitly).

### F2 — MEDIUM: animation loop never stops on idle (spec AC unmet)

Repro (production build, rAF instrumented via `addInitScript` counting `CSSStyleDeclaration.setProperty("--map-*")` writes — only `DottedMapArtwork.tsx:294-297` writes these):

1. Load `/`, open Controls, click Pause (`aria-pressed=false` confirmed).
2. Move pointer to y=892 (below `.hero-map-layer`, which spans the full hero 0,0→1440×885).
3. Wait >7 s: tilt-var writes continue at ~180–240/s (~45–60 fps × 4 vars). Expected: `shouldAnimate` → false → `cancelAnimationFrame`.

Root cause in `DottedMapArtwork.tsx`: `syncLoop()` (the only place `shouldAnimate` is evaluated, lines 243–263) is invoked only via `pokeRef` — which fires on pointer moves **inside** the layer (line 171–174), `activeZone`/control changes, `visibilitychange`, and the `IntersectionObserver`. Moving the pointer **outside** sets `pointer.inside=false` but never pokes (lines 165–175), and there is no 4 s idle timer, so the expired `isPointerActive` window is never re-checked. Once started, the rAF loop runs until offscreen/hidden.

Verified working: offscreen pause — scrolling the map out of view dropped rAF to 0 and resumed on return; `document.hidden` path shares the same `syncLoop` trigger. Impact: wasted CPU/battery while paused+idle; visually static (time frozen) so no user-visible artifact. Suggested fix direction (implementer): poke on pointer exit and/or a `setTimeout(IDLE_DELAY_MS)` re-check — do not implement here.

### F3 — verify:ui FAIL + a11y: collapsed controls stay focusable and fail tap-target audit

`.hero-map-controls.is-hidden` (`globals.css:232-236`) hides the panel with `opacity:0; pointer-events:none` only. Consequences: (a) `verify_ui.mjs` counts the invisible controls as visible interactive elements and flags Pause (28px), sliders (2px), Ripple switch (34×20), Reset (25px) as <44px tap targets at three viewports; (b) the controls remain in the keyboard tab order while invisible — Tab from the Controls toggle reaches Play/Speed/Parallax/Ripple/Reset with no visual focus indication. Recommend `display:none`/`visibility:hidden`/`hidden` or `inert` while collapsed (implementer decision; `aria-expanded` wiring already exists).

### F4 — LOW: tilt drift can retarget a second tap on small regions

The tilt wrapper drifts continuously (~few px/s). A second `touchscreen.tap` at coordinates resolved ~700 ms earlier landed on a neighboring region (NCR → Region III observed; the arm retargets rather than navigating). Re-aiming at the region's current position works (BARMM two-tap PASS). Real users aim at the visible region so impact is limited, but tiny regions (NCR ≈12×24 px hit area at 1440×900) are drift-sensitive; worth a reviewer note, not necessarily a change.

## 5. Skipped / notes

- "Dots form a recognizable PH map": verified quantitatively (dots drawn, per-region sampling unit-tested) and via screenshots; final legibility judgment is visual — reviewer should inspect `hero-map-003-*.png`.
- `verify:premium` / `verify_tanaw` not run — outside the task list.
- `hasTouch` context reported `pointer:coarse=true` even at desktop viewport, so the two-tap path was exercised with the real coarse-pointer branch.
- F2's idle case is only reachable when Play is off (playing counts as active per design §3); spec wording "stops when idle" is still unmet per F2.

---

## Re-verification (round 1 fixes)

Re-tested after `frontend_engineer` fixes for F1–F4. Fresh `npm.cmd run build` (PASS, 9/9 routes), then `next start` on :3100/:3101.

### Commands

| Command | Result |
|---|---|
| `npm.cmd run build` | **PASS** |
| `node scripts/verify_hero_map.mjs` | **PASS — 49/49 checks** (script updated for real-mobile two-tap, F3 focus checks, drift-tolerant hit-point resolution) |
| `npm.cmd run verify:ui` | **PASS — ALL CHECKS PASS** (previously 3 failures; hidden controls no longer counted as tap targets) |

### F1 — RESOLVED

`elementFromPoint` scan over all 18 region bboxes at **390×844 (`hasTouch`, `isMobile`)**: **18/18 reachable** (was 0/18). `.landing-intro { pointer-events:none }` + `a { pointer-events:auto }` lets taps pass through hero copy. Full two-tap verified on the real mobile viewport: first tap → tooltip + "Tap again to open this region", no navigation; second tap → `/dashboard?region=Bangsamoro Autonomous Region in Muslim Mindanao (BARMM)`. Note: motion was paused via the controls panel before tapping to eliminate fixed-coordinate flake from the drifting hit layer — the two-tap state machine is motion-independent. Desktop hover/click/Enter/Space re-verified PASS.

### F2 — RESOLVED

`--map-*` write instrumentation (`CSSStyleDeclaration.setProperty` counter, only `DottedMapArtwork` writes these vars): Play paused, pointer moved below `.hero-map-layer` → writes dropped from ~84/s to **0/s** ~2 s later (idle window expiry; last inside-activity was already ~2 s old). Writes resumed at ~76/s on pointer re-entry. Matches the claimed watchdog (`idleTimer` at `IDLE_DELAY_MS` + poke on pointer exit, `DottedMapArtwork.tsx:169-175, 277-292`).

### F3 — RESOLVED

`.hero-map-controls.is-hidden` now computes `visibility:hidden` (+ `visibility` added to the transition). Verified: computed style `hidden` while collapsed; Tab from the Controls toggle does **not** enter panel controls. `verify:ui` tap-target audit now passes at all viewports.

### F4 — RESOLVED (with observation)

`drift = s.playing && touchArm.current === null` (`DottedMapArtwork.tsx:322`) freezes the drift *drive* while a two-tap is armed. Mobile second tap at **identical coordinates** navigated successfully. Observation for the reviewer: freezing the drift target does not snap existing tilt — residual tilt keeps easing to rest for ~1 s after arming, so an automated same-coordinate retap inside that window can still miss (observed once mid-glide; passes once settled). A real user aims at the visibly-moving region, so impact is minimal — noted, not blocking.

### Re-verification artifacts

- `web/scripts/verify_hero_map.mjs` updated: real 390×844 mobile context, all-region reachability scan, F3 visibility/Tab checks, center-most hit-point resolution, click/tap retries for drift tolerance. Test-only changes; no application code touched.
- New screenshots: `hero-map-003-mobile-390-v2.png` (post-fix mobile hero).
