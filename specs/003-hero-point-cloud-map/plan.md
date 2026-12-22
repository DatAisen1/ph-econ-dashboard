# Implementation plan

Feature: dotted point-cloud map of the Philippines (specs/003-hero-point-cloud-map/spec.md, design.md).

Ordered, dependency-aware steps. Owners per `.codex/agents/` roles.

1. **Pure motion/sampling modules** — `frontend_engineer`.
   - New `web/src/lib/dotSampling.ts`: deterministic (seeded mulberry32) jittered-grid sampling of the 18 `projectRegions()` path strings into `{x, y, zone_id, edge}` points in the `0 0 680 480` viewBox space. Per-region dot floor (~90) so NCR/small islands stay legible; `edge` flag within ~4 viewBox units of the boundary. Budget ≈ `min(5200, viewportArea / 900)` allocated by projected area. No React, no canvas types, no `Math.random()` at runtime.
   - New `web/src/lib/mapMotion.ts`: pure math for layered low-amplitude wave offsets (≤ ~3 viewBox units displacement), the radial-in gaussian ripple/dimple (`R ≈ 46`, `σ ≈ R/2`, damped spring-back), and the idle state machine transitions (`active ↔ idle`, 4 s inactivity rule). All functions pure and unit-testable.
   - New `web/src/lib/pointCloudCanvas.ts`: canvas drawing helpers (DPR-capped backing store, `setTransform` from the SVG's rendered rect, per-dot size/alpha from `edge` flag and hero blue palette family). Canvas types allowed here; keep math in `mapMotion.ts`.
2. **Unit tests** — `frontend_engineer`.
   - Extend `web/scripts/test_metrics.cjs` (the repo's only node test harness; it transpiles `src/**/*.ts` via the TypeScript compiler — no new test dependency) to cover: deterministic sampling (same input → same output), all 18 `zone_id`s present, per-region floor respected, `edge` dots exist near boundaries, wave/ripple outputs stay within amplitude bounds and dots never leave their region bucket, idle state transitions.
3. **Component revision** — `frontend_engineer`.
   - `web/src/components/DottedMapArtwork.tsx`: wrap canvas + SVG in `.hero-map-tilt-wrap` (single transform target for the existing `--map-tilt-*`/`--map-d*` vars); canvas `aria-hidden`, SVG becomes transparent hit layer only (same 18 `<path>`s, `tabIndex`/`role="link"`/`aria-label`/`:focus-visible` unchanged); init sampling once per mount; single rAF loop driven by `mapMotion.ts`; `ResizeObserver` on the SVG rect to size the canvas backing store (DPR ≤ 2).
   - **Canvas fallback**: if `getContext("2d")` returns null, render the pre-feature pattern-fill SVG painting (existing `-dots-*` patterns) with identical pointer/keyboard behavior — graceful degradation, not a second maintained path.
   - **Idle/perf**: pause rAF when IntersectionObserver reports offscreen, `document.hidden`, or 4 s with pointer outside + no tooltip; resume on pointer/keyboard activity, tooltip open, controls interaction, re-entry, `visibilitychange`. Remove all listeners/observers/frames in effect cleanup.
   - **Reduced motion** (planner decision, see below): when `usePrefersReducedMotion()` is true the loop never starts — render one static canvas frame at init; **disable parallax tilt entirely** (tightens current behavior, which kept pointer parallax). Controls panel stays operable but visually inert.
   - **Two-tap touch** (coarse pointers): first tap sets `activeZone` + tooltip with "Tap again to open this region"; second tap on same region within ~4 s navigates; tap elsewhere/different region/timeout clears or retargets. Detect via `pointerType`/`matchMedia("(pointer: coarse)")`. Keyboard Enter/Space unchanged (direct navigation). Requires UX-CONTRACT.md amendment — contract change flagged for approval per AGENTS.md.
4. **Controls panel** — `frontend_engineer` (same component pass).
   - Planner decision on the flagged question: **dedicated Ripple toggle** (default on), not folded into Speed. Justification: the spec requires controls to "adjust wave/parallax/ripple behavior"; a toggle is the minimal honest affordance and is already wireframed in design.md §12.4. Folding into Speed would couple two unrelated behaviors and make ripple undisablable while animating. Extend `resetMotion()` to also restore ripple=on and clear pointer/tooltip state. `panelOpen` initial state → `false` (collapsed by default).
5. **CSS** — `frontend_engineer`.
   - `web/src/app/globals.css`: move the `.hero-map-art` transform block (perspective/rotate/scale(1.06) overfill, incl. the ≤760px centered variant) onto `.hero-map-tilt-wrap`; add `.hero-map-canvas` sizing rules; add `.hero-map-ripple` switch styles; bump `.hero-map-controls-toggle` min-height 36px → 44px touch target; verify mobile rules (map centered/faded, tooltip/caption/controls positions) still apply through the wrapper.
6. **Docs** — `frontend_engineer`.
   - `UX-CONTRACT.md` line ~18: update hero-map description from "activating it opens /dashboard?region=" to document first-tap=details / second-tap=navigate on touch, Enter/Space direct navigation, and reduced-motion static behavior.
   - Record geometry-gap check result in handoff (see task 8).
7. **Geometry-gap audit** — `frontend_engineer`.
   - Run the sampler against the real `ph_regions.json` + `projectRegions()` output; confirm all 18 regions meet the ~90-dot floor and NCR/small islands are individually legible. If any region falls short, STOP and report the gap with a proposed official source URL (PSA/HDX shapefile) per spec — do not substitute geometry.
8. **Verification** — `tester`.
   - From `web/`: `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run check:design`, `npm run verify:ui`. Browser checks: all 18 regions hit-test; tooltip content incl. unavailable state; click/Enter/Space deep links; two-tap touch sequence; collapsed-by-default controls and Ripple toggle; reduced-motion static frame (no wave/parallax/ripple); idle stop after 4 s and offscreen/hidden pause; keyboard tab order and visible focus; both themes at the four supported viewport sizes.
9. **Review** — `reviewer`.
   - Correctness, accessibility (canvas aria-hidden, SVG semantics, focus), performance (DPR cap, dot budget, cleanup), maintainability (pure-module split). Return actionable findings to `frontend_engineer`; reproduce with failing tests where practical.
10. **Release** — `devops_sre`.
    - Release notes + checklist only. Spec non-goal: no deployment without explicit user approval.

## Planner decisions on flagged open items

- **Ripple control**: dedicated toggle (default on). See task 4.
- **Reduced-motion scope**: fully static — no wave, no parallax tilt, no ripple. Aligns with spec wording "no wave, parallax, or ripple"; supersedes the current keep-parallax-under-reduced-motion behavior.
- **Idle definition** (from design.md §3): inactive = no pointer/keyboard activity for 4 s AND pointer outside map AND no open tooltip → cancel rAF; resume on activity, tooltip, controls, IntersectionObserver re-entry, or `visibilitychange` to visible.
