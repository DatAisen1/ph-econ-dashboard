# Tasks

- [x] 1. Add pure modules `web/src/lib/dotSampling.ts` (deterministic seeded sampling of `projectRegions()` paths → `{x, y, zone_id, edge}` dots, ~5200 budget, ~90-dot per-region floor) and `web/src/lib/mapMotion.ts` (wave offsets, gaussian ripple/dimple with spring-back, idle state machine). `frontend_engineer`
- [x] 2. Add `web/src/lib/pointCloudCanvas.ts` canvas draw helpers (DPR ≤ 2, transform from SVG rendered rect, edge-based size/alpha, hero blue palette). `frontend_engineer`
- [x] 3. Extend `web/scripts/test_metrics.cjs` with unit tests for sampling determinism, all 18 zone_ids, per-region floor, edge flags, wave/ripple amplitude bounds, idle transitions. `frontend_engineer`
- [x] 4. Revise `DottedMapArtwork.tsx`: `.hero-map-tilt-wrap` shared transform, canvas + transparent SVG hit layer, sampling init, rAF loop, idle/offscreen/hidden pause-resume, full listener/frame cleanup, reduced-motion single static frame with parallax disabled, canvas→SVG-pattern fallback. `frontend_engineer`
- [x] 5. Implement two-tap touch flow (first tap details + "Tap again" hint, second tap navigates, timeout/elsewhere clears) with coarse-pointer detection; keep Enter/Space direct. `frontend_engineer`
- [x] 6. Update controls panel: collapsed by default, add Ripple toggle (default on), extend Reset to restore ripple + clear pointer/tooltip state. `frontend_engineer`
- [x] 7. Update `globals.css`: move tilt transform block to `.hero-map-tilt-wrap`, add canvas + ripple-switch styles, bump controls toggle to 44px, verify mobile rules. `frontend_engineer`
- [x] 8. Run geometry-gap audit on real `ph_regions.json`; if any region misses the ~90-dot floor, stop and report gap + proposed official source URL. `frontend_engineer`
- [x] 9. Update `UX-CONTRACT.md` (~line 18): document two-tap touch flow and reduced-motion static map. `frontend_engineer`
- [ ] 10. Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run check:design`, `npm run verify:ui` from `web/`; browser-verify hover/focus/click/keyboard, two-tap touch, controls, reduced motion, idle stop, both themes, four viewports. `tester`
- [ ] 11. Review correctness, accessibility, performance, maintainability; return findings to implementer. `reviewer`
- [ ] 12. Prepare release notes and release checklist; no deployment without explicit approval. `devops_sre`
