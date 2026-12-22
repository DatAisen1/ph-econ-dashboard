# Implementation plan

1. Add `getRegionYoySnapshot(data, regionNames)` to `web/src/lib/cpiMetrics.ts` returning per-region latest YoY, latest date, and comparison date.
2. Convert `web/src/components/DottedMapArtwork.tsx` into a client component (`"use client"`) that renders the map as a `.hero-map-layer` background: projected region paths, hover/focus state, cursor-following tooltip, keyboard activation via `useRouter` to `/dashboard?region=`.
3. Update `LandingPage.tsx`: compute region stats server-side from `ph_detail.json` + `ph_regions.json`, render the map inside `.landing-hero`, drop the `.landing-visual` panel.
4. Update `globals.css`: hero grid becomes single-column intro; add `.hero-map-layer`, region, tooltip, caption, and mask styles; remove obsolete `.landing-visual`/`.landing-map-art`/`.landing-art-caption` rules; mobile adjustments.
5. Update `UX-CONTRACT.md` hero description.
6. Verify: `npm test`, `lint`, `typecheck`, `build`, `check:design`, `verify:ui`; browser check hover/keyboard/click on `/`.
