# Design — dotted point-cloud map of the Philippines

Scope: frontend only, inside `web/`. This document resolves the spec's open questions
(`specs/003-hero-point-cloud-map/spec.md`) against the existing patterns in
`DottedMapArtwork.tsx`, `globals.css` (`.hero-map-*`, `.landing-hero-*`), `DESIGN.md`,
and `UX-CONTRACT.md`. No new dependencies; `d3-geo` is already installed.

## 1. Architecture and layering

```
.hero-map-layer          (existing: absolute, inset 0, z-index 0; receives parallax vars)
└─ .hero-map-tilt-wrap   NEW: single CSS 3D transform target for canvas + SVG hit layer
   ├─ <canvas>           NEW: aria-hidden, draws dots in viewBox space
   ├─ <svg>              re-purposed: transparent hit layer ONLY (no painted fills)
   │    └─ <path> ×18    keep tabIndex/role=link/focus-visible styling
   ├─ .hero-map-scrim    unchanged
   ├─ .hero-map-tip      unchanged except touch wording (see §6)
   ├─ .hero-map-caption  unchanged
   └─ .hero-map-controls-wrap   unchanged position; collapsed by default (see §7)
```

### Decision: shared viewBox + one tilt wrapper (resolves spec open question 1)

**Chosen approach:** the canvas and the SVG hit layer live inside one wrapper
(`.hero-map-tilt-wrap`) that owns the existing `perspective() rotateX/rotateY
translate3d scale(1.06)` transform driven by the existing `--map-tilt-*` / `--map-d*`
custom properties. The canvas is sized to the SVG's rendered box and draws dots in
the same `0 0 680 480` viewBox coordinate space (via `ctx.setTransform` scaling to
`devicePixelRatio`-capped backing store). The SVG keeps `viewBox="0 0 680 480"` and
`preserveAspectRatio="xMidYMid meet"` with transparent path fills used solely for
`pointer-events: fill` hit testing.

**Justification:** any tilt applied to canvas and SVG through the *same* transform on a
common ancestor is mathematically identical for both, so alignment holds at every
size, DPR, and tilt angle without re-projecting hit regions or syncing two transform
stacks. The alternative — the canvas projecting dots in its own 3D space while CSS
tilts the SVG — would force the hit layer to re-race perspective (rotated SVG path
geometry is not trivially invertible in JS and drifts under `scale(1.06)` overfill).
The wrapper approach also preserves the existing mobile centered/faded layout rules
by moving the `.hero-map-art` transform block from the SVG class to the wrapper class
(see §9).

Wave/parallax *displacement* of individual dots stays subtle: per-dot offset ≤ ~2px
in viewBox units applied on the canvas only. Because displacement is sub-pixel-scale
relative to region widths, hit alignment stays within a dot radius — the same
fuzziness the current pattern-fill map already has.

**Fallback if canvas is unavailable** (`getContext("2d")` returns null): keep the
existing pattern-fill SVG painting as a static fallback — the 18 paths render with the
current `-dots-*` pattern fills, no wave/ripple, and all pointer/keyboard behavior is
unchanged because the hit layer is the same markup either way. This is graceful
degeneration, not a second rendering path to maintain: the fallback is the pre-feature
component, kept in-tree until canvas sampling is verified.

## 2. Dot sampling (resolves spec open question 3)

New pure module `web/src/lib/dotSampling.ts` (testable, no React, no canvas types):

- Input: `projectRegions()` output — the 18 real SVG path strings over
  `ph_regions.json` — plus a target dot budget.
- Approach: **deterministic jittered-grid sampling inside each path**. For each
  region path, rasterize the path once offscreen (implementation detail: an
  `OffscreenCanvas`/2d context is used only inside the sampler during init; the pure
  function returns point arrays so tests can run under node with a lightweight
  path→polygon conversion or injected sampler). Alternative accepted approach:
  sample each SVG subpath's `M/L/C` commands into polylines and point-in-polygon test
  grid candidates. Either way the result is the same contract: `Array<{x, y, zone_id,
  edge: boolean}>` in viewBox coordinates.
- Determinism: fixed seed (e.g., mulberry32) so sampling is stable across renders and
  testable; no `Math.random()` at runtime per frame.
- **Edge/coastline emphasis:** a dot is `edge: true` when it lies within ~4 viewBox
  units of the path boundary (distance check against the sampled boundary polylines).
  Edge dots render at full brightness and ~15% larger radius; interior dots render
  dimmer. This guarantees the archipelago silhouette reads as a map at rest.
- **Density budget:** total dots target ≈ `min(5200, viewportArea / 900)` in viewBox
  units, allocated per-region proportional to projected area, with a per-region floor
  (~90 dots) so NCR and small islands stay individually legible and selectable. If a
  region's geometry yields fewer than the floor, the implementer reports the gap per
  spec §"Geometry and data" with an official source URL (PSA/HDX shapefile) — never
  fabricate geometry.
- Output is memoized once per mount (projection is static); resize only rescales
  rendering, not sampling.

## 3. Animation model (resolves spec open question 2)

Single `requestAnimationFrame` loop, state machine `idle → active`:

- **Active** when any of: `playing` control is on, pointer is inside the map layer,
  pointer moved within the last 4 s, or a tooltip is open. Wave phase, drift, and
  ripple spring all advance only while active and `!reducedMotion`.
- **Idle** = no pointer/keyboard activity for **4 seconds** AND pointer outside the
  map AND no open tooltip → `cancelAnimationFrame`, canvas keeps last frame.
- Resume triggers: `pointermove`/`pointerdown`/`keydown` on the layer, tooltip open,
  controls interaction, `IntersectionObserver` re-entry, `document.visibilitychange`
  to visible.
- `IntersectionObserver` on `.hero-map-layer`: when offscreen (>0% threshold fails),
  pause regardless of idle state; re-observe on return.
- `document.hidden`: pause; resume on `visibilitychange`.
- All listeners, observers, and the rAF handle are removed in the effect cleanup —
  mirrors the existing cleanup pattern in `DottedMapArtwork.tsx`.

**Reduced motion:** when `usePrefersReducedMotion()` is true, the loop never starts;
the canvas renders **one static frame** at init (dots at base positions, no wave,
no ripple response). Pointer parallax tilt on the wrapper is also disabled — reduced
motion gets a fully static map, matching "no wave, parallax, or ripple" in the spec.
(The current code keeps parallax under reduced motion; this feature tightens that to
the spec's wording — flag for implementer.)

## 4. Rendering and ripple/dimple (resolves spec open question 4)

Canvas draw, per frame, per dot:

```
pos   = base + waveOffset(zone, t, speed) + rippleOffset(dot, pointer)
alpha = edge ? 0.95 : 0.55   (dimmed further inside non-active regions per existing opacity rules)
r     = edge ? 1.6 : 1.1      (viewBox units, scaled by transform)
```

- **Wave:** layered low-amplitude sine fields (2–3 octaves, wavelengths ~140–320
  viewBox units, amplitude ≤ 2 units) plus a slow diagonal drift phase. Amplitude and
  speed are multiplied by the Speed control; Parallax control scales pointer-driven
  tilt only (unchanged `--map-tilt-*` math). Subtlety bound: max dot displacement
  ~3 viewBox units ≈ under half a region-label width; verified visually that no
  region shape breaks at any control setting.
- **Ripple/dimple:** pointer position in viewBox space produces a gaussian depression:
  dots within radius **R = 46 viewBox units** get `offset = -dir * A * exp(-d²/2σ²)`,
  `σ ≈ R/2`, `A ≤ 3 units`, direction = toward/away from pointer chosen so dots
  *dimples inward* (displace toward map centroid of local neighborhood — implementer
  may simplify to radial-in toward the pointer-adjacent centroid; the visual target
  is a gentle local well, not dispersal). Velocity-proportional amplitude springs
  back: `A` eases to 0 with a damped spring (~300 ms settle) when the pointer leaves;
  dots always return to `base + waveOffset` — no permanent displacement, no dot ever
  crosses a region boundary (clamp: dots keep their `zone_id` rendering bucket and
  color; displacement is purely positional).
- Region under cursor stays readable: ripple only affects dots, the SVG hit layer and
  `.is-active` opacity/stroke treatment are untouched, and the tooltip still shows.

## 5. Interaction flows

### Desktop (pointer fine)

| Input | Result |
|---|---|
| `pointermove` over region | Tooltip opens (existing `.hero-map-tip`, `role="status"`); region dims others via existing `:hover`/`.is-active` CSS; ripple follows pointer |
| `pointerleave` map | Tooltip closes; ripple springs back; idle timer starts |
| Click / Enter / Space on region path | `router.push("/dashboard?region=<name>")` — unchanged |
| Tab | Focus moves through the 18 `<path>` elements in DOM order; `:focus-visible` white stroke (existing); tooltip opens on focus, closes on blur |

### Touch (pointer coarse) — NEW two-tap flow (supersedes UX-CONTRACT line 18 and specs/002 design.md)

```
FIRST TAP on region        SECOND TAP same region (within ~4s)   TAP elsewhere / timeout
┌─────────────────────┐    ┌──────────────────────────────┐      ┌──────────────────┐
│ region details      │    │ navigate to                  │      │ clear tooltip,   │
│ tooltip pinned open │ →  │ /dashboard?region=<name>     │  →   │ selection resets │
│ + hint "Tap again   │    │ (same as click/Enter)        │      │ to no region     │
│   to open dashboard"│    │                              │      │                  │
└─────────────────────┘    └──────────────────────────────┘      └──────────────────┘
```

- First `pointerdown`/`click` on a region on coarse pointers sets `activeZone` and
  shows the tooltip with an added hint line **"Tap again to open this region"**
  (replacing "Enter to explore this region" on touch). A small dismiss affordance —
  tapping the already-active region's tooltip-adjacent scrim area, tapping a
  different region, or the 4 s timeout — clears it.
- Second activation on the **same** region navigates. Implementation: track
  `lastTappedZone` + timestamp; a `click` on the same zone within the window calls
  `openRegion()`. Distinguish from hover: on touch, `pointerenter` does not fire
  reliably, so `activeZone` is driven by `click`/`pointerdown` on coarse pointers
  and by `mouseenter`/`focus` on fine pointers (feature-detect via
  `matchMedia("(pointer: coarse)")` or `pointerType` on the event).
- Keyboard path is unchanged: Enter/Space always navigates directly (no two-step).
- **UX-CONTRACT.md update required:** line 18 ("activating it opens
  `/dashboard?region=<name>`") and the 002 design.md "tap activates navigation
  directly" must be amended to document first-tap=details, second-tap=navigate.
  This is a contract change, not just an implementation detail — flag to planner for
  approval before implementation.

## 6. Tooltip content

Unchanged data (`stats` from `getRegionYoySnapshot`, `ph_detail` snapshot only):
region name, `YoY +x.x%` or **"unavailable"** when `yoy === null`, latest +
comparison dates via `formatDateLabel`. Only the hint line changes per §5. Missing
observation stays "unavailable" — never substitute another month (repo data rule).

## 7. Controls panel (resolves spec open question 6)

- **Collapsed by default** (`panelOpen` initial state `false` — currently `true`).
  Toggle pill (`hero-map-controls-toggle`, "Controls"/sliders glyph + label)
  unchanged; `aria-expanded`/`aria-controls` wiring unchanged.
- Expanded panel contents — same `.hero-map-controls` card, same position
  (`.hero-map-controls-wrap`, above caption):
  - **Play/Pause** (`aria-pressed`, existing icons)
  - **Speed** slider 0.1–2.5× (existing)
  - **Parallax** slider 0–100% (existing)
  - **Ripple** toggle — NEW small checkbox/switch row, default on; lets users disable
    the dimple without disabling the whole animation. (Spec requires ripple control
    only insofar as controls "adjust wave/parallax/ripple behavior"; a dedicated
    toggle is the minimal honest affordance. If planner prefers fewer controls, fold
    ripple off when Speed = paused — decide at plan review.)
  - **Reset** — restores playing=true, speed=1, parallax=60, ripple=on, clears
    pointer/tooltip state (existing `resetMotion` extended).
- **Reduced motion:** panel remains visible and operable, but the map is a static
  frame. Sliders still move (they preview nothing visually until motion is allowed);
  simplest honest behavior — keep controls enabled, no special-casing, since reduced
  motion already guarantees a static map. Do NOT hide the panel: hiding removes
  discoverability and the controls are harmless. Play/Pause under reduced motion is a
  no-op visually.

## 8. States

### Empty / unavailable

- Region with `yoy === null` → tooltip shows `YoY unavailable` exactly as today;
  `aria-label` on the path says "unavailable". No fabricated value.
- All 18 regions always render (data contract guarantees features); no empty-map
  state exists. If `ph_regions.json` ever fails to load, the whole component fails
  at build/import — same as today; no new error boundary needed.
- **Canvas init failure** → SVG pattern-fill fallback (§1); visually identical to
  the pre-feature map.

### Error

- No new runtime error surface. Canvas context loss (`webglcontextlost` does not
  apply to 2d; `getContext` null is the only failure) → fallback above.
- Router push failure is handled by Next.js as today.

## 9. Responsive (resolves spec open question 8)

- **≥761px:** unchanged layout — `.hero-map-art` block moves to
  `.hero-map-tilt-wrap` (same absolute positioning, `aspect-ratio 680/480`, height
  100%, right-aligned, scale(1.06) overfill). Canvas fills the wrapper's content box;
  SVG `viewBox` letterboxes identically (`meet`), so canvas must compute its draw
  transform from the SVG's *rendered* rect, not the wrapper's — implementer: read
  `svg.getBoundingClientRect()` each resize (ResizeObserver) and set canvas
  width/height + `setTransform` accordingly. Both share identical aspect math so
  they never drift.
- **≤760px:** existing mobile rules carry over — map centered at `left:50%;
  top:50%`, `width: min(130vw,560px)`, `opacity:.5`, faded behind copy. The tilt
  wrapper gets the mobile transform block (translate(-50%,-50%) + perspective(900px)
  …). Dot budget scales down (target ≈ 60% of desktop) since the map renders smaller
  relative to viewport; sampling budget formula already accounts via viewport area.
- **Controls panel on small screens:** unchanged `.hero-map-controls-wrap` position
  (`right:16px; bottom:calc(10% + 96px)`); panel width 216px fits ≥320px viewports.
  Toggle stays a 44px+ touch target (current 36px min-height — bump to 44px to match
  `.landing-secondary`/`landing-nav` touch minimums; flag as minor CSS tweak).
- Scrim, tooltip (`bottom:22%; right:16px` on mobile), and caption positions
  unchanged.

## 10. Accessibility

- SVG `<path>`s keep `tabIndex={0}`, `role="link"`, descriptive `aria-label`
  (region name + YoY + "Open in the CPI dashboard"), and `:focus-visible` white
  stroke — unchanged.
- **Canvas is `aria-hidden="true"`**; the SVG provides all semantics. Hit layer is
  the accessibility tree; canvas is pure decoration.
- Tooltip keeps `role="status"` (polite live region) — it announces on open.
- Touch hint text is inside the tooltip so screen readers get it via the same
  status region; the `aria-label` stays navigation-worded ("Open in the CPI
  dashboard") since Enter/Space still navigate directly.
- Focus order: paths in DOM order = PSA region order in `ph_regions.json`; no
  tabindex changes. Focus visible at all times (stroke, not outline — existing
  pattern, contrast #fff on navy ≥ 4.5:1).
- Controls: toggle `aria-expanded`, sliders have `<label>`s, Play/Pause
  `aria-pressed`, Reset is a named button — all unchanged.
- Keyboard: Enter/Space navigate; Escape optionally clears an open tooltip
  (nice-to-have; not required by spec — leave to implementer, default: no-op).

## 11. Themes and tokens

- Hero is dark navy in both themes (`.landing-hero` hardcodes navy gradient; hero
  tokens `--hero-panel/ink/muted/frame/accent` are identical light/dark in
  `DESIGN.md`/`:root`). Canvas dot colors should derive from the same palette family
  as today's `shades` (`#68add7 #83c9ef #4a85ae #a3dcf6 #5798c2`) — these are
  hero-scoped literals already in the component, NOT theme tokens. Per spec,
  "existing Tanaw runtime design tokens" means: keep dot palette within the hero
  blue family already shipped (no new palette literals like the reference's
  purple/orange); panel/tooltip/borders use the existing `#152330ed`/`#7294aa66`/
  `#9fd4f2`/`#bfcedb` hero literals already in globals.css — unchanged.
- Contrast: dots are decorative (aria-hidden); hero copy contrast unchanged since
  scrim and hero background are untouched. Active region stroke `#9fd4f2` on navy
  passes; tooltip text `#eaf1f7`/`#bfcedb` on `#152330ed` unchanged.

## 12. Text wireframes

### 12.1 Default state (desktop, playing)

```
┌──────────────────────────────────────────────────────────────────┐
│ Tanaw   CPI  Compare  Calculator  About            [Explore →]  │
│                                                                  │
│  Philippine economic briefing                                   │
│  The bigger picture.                                             │
│  Closer to home.              · · · · · · · · · · · · · · · · · │
│  Explore Philippine consumer    · · · · · · ·  (dots wave        │
│  prices, compare regional…      · · · · · · ·   gently; archi-   │
│  [Explore dashboard ↗]          · · · · · · ·   pelago reads)   │
│  Discover Tanaw ↓               · · · · · · · · · · · · · · ·   │
│                                  · · · · · · · · · · · · · · ·  │
│                                  · · · · · · · · · · · · · · ·  │
│                                                    ┌──────────┐  │
│                                  ⌗ 18 regions ·     │ Controls │  │
│                                  illustrative dots  │  (pill)  │  │
│                                                    └──────────┘  │
│                                                    [caption]     │
│ Tanaw / Public statistics      PSA OpenSTAT · World Bank         │
└──────────────────────────────────────────────────────────────────┘
        dots = canvas (aria-hidden) · hit layer = invisible SVG paths on top
```

### 12.2 Hover / keyboard focus tooltip (desktop)

```
   pointer over "Cordillera Administrative Region"
                          ┌───────────────────────────────┐
                          │ Cordillera Administrative      │
                          │ Region                        │
                          │ YoY +3.2%                     │
                          │ Latest Aug 2025 · vs Aug 2024 │
                          │ Enter to explore this region  │
                          └───────────────────────────────┘
   other 17 regions dim to ~45% opacity; hovered region keeps full
   brightness + #9fd4f2 stroke; dots under pointer dimpling inward
   (radius ≤46 viewBox units, springs back on leave)
```

### 12.3 Touch first-tap state

```
   tap once on region (finger)
                          ┌───────────────────────────────┐
                          │ Davao Region                  │
                          │ YoY +4.1%                     │
                          │ Latest Aug 2025 · vs Aug 2024 │
                          │ Tap again to open this region │
                          └───────────────────────────────┘
   tooltip stays pinned ~4s or until: tap same region again
   (→ navigate), tap different region (→ retarget), tap empty
   map area / scrim (→ clear), or Escape-equivalent timeout.
   Map remains visible behind tooltip; dots keep animating.
```

### 12.4 Expanded controls panel

```
                          ┌──────────────────────────┐
                          │ MAP MOTION          [❚❚] │
                          │ ──────────────────────── │
                          │ Speed          1.0×      │
                          │ ●━━━━━━━━━━━━━━○         │
                          │ Parallax        60%      │
                          │ ○━━━━━━━━━━●━━━━━         │
                          │ Ripple           [on]    │
                          │ ──────────────────────── │
                          │                    Reset │
                          └──────────────────────────┘
   positioned in .hero-map-controls-wrap above the caption;
   collapses to the "Controls" pill when toggled or on Reset+close.
```

### 12.5 Collapsed toggle (default)

```
                          ┌──────────────────┐
                          │ ☰ Controls       │   ← .hero-map-controls-toggle
                          └──────────────────┘
   pill only; panel (.hero-map-controls.is-hidden) is opacity:0,
   translateY(6px), pointer-events:none — DOM stays mounted so
   aria-controls/aria-expanded remain valid.
```

### 12.6 Reduced-motion static state

```
   prefers-reduced-motion: reduce
   ┌──────────────────────────────────────────────┐
   │ intro copy …        · · · · · · · · · · · ·  │
   │                      · · · · · · · · · · ·   │
   │                      · · · · · · · · · · ·   │  dots frozen at
   │                      · · · · · · · · · · ·   │  base positions:
   │                      · · · · · · · · · · ·   │  no wave, no
   │                      · · · · · · · · · · ·   │  parallax tilt,
   │ [Controls pill]                           ·  │  no ripple; hover/
   │                                            · │  focus/click all
   └──────────────────────────────────────────────┘  still work
   Controls panel still opens; sliders are inert
   visually (map never animates regardless).
```

## 13. Spec acceptance-criteria map

| Spec criterion | Design section |
|---|---|
| Dots sampled from real `projectRegions()` paths, all 18 regions, small islands/NCR legible | §2 (per-region floor ~90 dots; geometry-gap reporting rule) |
| Archipelago silhouette legible; coastline dots brighter | §2 (`edge` flag, brighter/larger edge dots), §4 |
| Subtle wave; map readable at all times; no dispersal/vortex | §4 (amplitude ≤3 units, radial-in dimple only, dots keep zone) |
| Tanaw tokens, no new palette literals | §11 |
| DPR ≤2, dot count scales on small viewports | §4 init, §9 (60% budget ≤760px) |
| Pure functions outside React; separated concerns | §2 (`lib/dotSampling.ts`), §3 (motion module), §4 (renderer) |
| Hover/focus tooltip w/ YoY + dates + unavailable; `ph_detail` only | §6 |
| Click/Enter/Space → `/dashboard?region=` | §5 desktop |
| Touch first-tap details, second-tap navigate | §5 touch + wireframes 12.3; **UX-CONTRACT update flagged** |
| Keyboard focus on 18 regions, visible indicator, tab order | §10 |
| Transparent SVG hit layer aligned at every size/tilt | §1 (shared tilt wrapper, shared viewBox space) |
| Controls: Play/Pause, Speed, Parallax, Reset; collapsed default | §7 + wireframes 12.4/12.5 |
| Reduced motion → static readable map | §3, wireframe 12.6 |
| Loop stops offscreen/hidden/idle; clean resume; full cleanup | §3 |
| Offline, no runtime requests | unchanged — all data bundled at build |
| Hero text contrast both themes | §11 (unchanged scrim/hero; decorative canvas) |

## 14. Open items for planner

1. **UX-CONTRACT.md amendment** for the two-tap touch flow (§5) — approval needed
   before implementation since it changes a documented interaction.
2. Ripple toggle vs. fold-into-Speed decision (§7).
3. Reduced-motion parallax tightening: current code keeps pointer parallax under
   reduced motion; spec says "no wave, parallax, or ripple" — design chooses full
   static; confirm.
4. Controls toggle min-height 36→44px for touch (§9) — trivial CSS change, included
   for completeness.
