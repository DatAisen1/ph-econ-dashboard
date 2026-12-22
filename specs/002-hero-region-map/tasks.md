# Tasks

- [x] 1. Add `getRegionYoySnapshot` to `web/src/lib/cpiMetrics.ts`.
- [x] 2. Make `DottedMapArtwork` an interactive client component with tooltip and dashboard deep links.
- [x] 3. Recompose `LandingPage` hero and update `globals.css`.
- [x] 4. Update `UX-CONTRACT.md`.
- [x] 5. Run frontend checks and browser verification; record results.

## Verification

Passed `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run check:design`, and `npm run verify:ui` from `web/`.

Browser checks (Playwright, dev server): all 18 region paths hit-test and show the tooltip on hover; tooltip shows region name, YoY, latest and comparison months; click and keyboard Enter navigate to `/dashboard?region=<name>`; mobile tap navigates as well. `pointer-events: fill` makes the whole region interior interactive rather than only the painted dots.
