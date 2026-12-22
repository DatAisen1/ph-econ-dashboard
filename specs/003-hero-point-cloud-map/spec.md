# Dotted point-cloud map of the Philippines

## User story

As a visitor on the landing page, I want the hero to render a recognizable dotted map of the Philippine regions that gently waves and tilts with my pointer and ripples where I hover — so the archipelago reads as a map while the brief feels alive, and I can still inspect each region's latest inflation and open it in the dashboard.

## Context

- Replaces the current SVG-pattern treatment in `web/src/components/DottedMapArtwork.tsx`, which already has pointer parallax, a dot-pattern flow loop, and a "Map motion" control panel (Play/Pause, Speed, Parallax, Reset). This feature extends or supersedes those controls rather than duplicating them.
- A standalone HTML reference (perspective-projected dot grid, layered trig waves + gaussian ridges, parallax tilt, glass control panel) is visual reference only. It must not be copied as an abstract wave grid or portal effect — the real 18 PSA region geometries drive everything, and the result must read as a map.
- Frontend only inside `web/`. No pipeline, data-contract, calculation, or `ph_regions.json` changes. No new dependencies or architectural layers.

## Acceptance criteria

### Geometry and data

- Dot positions are sampled from the real projected region paths produced by `projectRegions()` over `web/public/data/ph_regions.json`. No hand-drawn polygons, no abstract grid replacing region shapes.
- The dot distribution must make the Philippine archipelago and all 18 regions recognizable as a map: dots fill region interiors and trace coastlines so the archipelago silhouette stays legible at rest.
- All 18 regions render and stay individually selectable, including small islands and NCR. Dot sampling resolves each region's `zone_id`.
- If sampling reveals insufficient geometry detail (e.g., collapsed or coarsely simplified small islands), the implementer reports the gap and proposes an official source URL (e.g., PSA/HDX shapefile) instead of substituting made-up geometry.

### Rendering

- Regions render as canvas dots with subtle depth-based size/brightness; coastline dots are visually brighter than interior dots. Any wave displacement stays subtle enough that region shapes remain readable at all times — map legibility takes priority over the 3D effect.
- Dots use the existing Tanaw runtime design tokens in `web/src/app/globals.css` / `DESIGN.md` — no new palette literals.
- `devicePixelRatio` is capped at 2; dot count scales down on small viewports.
- Dot sampling, animation stepping, and per-dot rendering logic live in testable pure functions outside React (e.g., `web/src/lib/`), mirroring the existing "calculations independent of React" rule.
- Concerns are separated: sampling, animation, rendering, controls, and tooltip are distinct modules/units.

### Interaction

- Pointer proximity produces a subtle local effect only: dots near the pointer gently dimples/ripples or displace a small amount and spring back to their map positions. No outward dispersal, no vortex or portal opening, and dots never leave their region. The region under the cursor stays clearly readable and map-shaped throughout.
- Hover/focus still shows the tooltip with region name, latest YoY CPI change, observation dates, and the unavailable state when data is missing — values come only from the existing `ph_detail` snapshot.
- Click, Enter, and Space open `/dashboard?region=<psa_geolocation_name>`.
- Touch: first tap shows the region details/tooltip; a second tap on the same region (or a clear action) opens the dashboard.
- Keyboard focus remains on each of the 18 regions with a visible focus indicator; tab order and Enter/Space activation still work.
- A transparent SVG layer aligned with the canvas at every size and tilt provides the hover/focus/click targets for pointer, keyboard, and screen readers. Alignment must hold across resize and parallax tilt.

### Controls

- A controls panel offers Play/Pause, Speed, Parallax, and Reset, collapsed by default, reusing/extending the existing `hero-map-controls` pattern.
- Controls adjust wave/parallax/ripple behavior only; there is no map upload or file input.
- Reset restores default playing/speed/parallax state.

### Motion, performance, and accessibility

- Under `prefers-reduced-motion: reduce`: no wave, parallax, or ripple — a static, readable map.
- The animation loop stops when the map is offscreen, the tab is hidden, or idle; it resumes cleanly on return. All listeners, observers, and `requestAnimationFrame` handles are removed on unmount.
- Works fully offline once loaded; no runtime external requests (fonts, tiles, APIs).
- Hero text keeps sufficient contrast over the canvas in both themes at all breakpoints; the map stays decorative where required by UX-CONTRACT.

## Verification expectations

- `npm test`, `npm run lint`, `npm run typecheck`, and `npm run build` pass from `web/`; new pure logic gets unit tests where the repo's test setup supports it.
- `npm run verify:ui` run as relevant, checking keyboard navigation, touch tap sequence, reduced-motion rendering, and the four supported viewport sizes / both themes.

## Non-goals

- No portal/vortex/dispersal effect: dots do not fly outward, scatter away from the map, or reform like an opening — the point cloud always remains a recognizable Philippine region map.
- No abstract wave-grid surface or standalone HTML reference copied as the map; the reference informs styling only.
- No changes to data ingestion, dbt models, the JSON exporter, or the browser data contract; `ph_regions.json` and `ph_detail.json` are consumed as-is.
- No changes to dashboard regional map/filters or any calculation definitions.
- No new runtime dependencies, map libraries beyond what's already installed (e.g., `d3-geo`), or architectural layers.
- No deployment.
