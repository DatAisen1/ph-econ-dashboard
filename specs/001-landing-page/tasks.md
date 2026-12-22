# Tasks

- [x] 1. Preserve the CPI page at `/dashboard`.
- [x] 2. Create the responsive landing page at `/`.
- [x] 3. Update shared navigation and dashboard links.
- [x] 4. Update route and landing-page browser checks.
- [x] 5. Run relevant frontend checks and record results.
- [x] 6. Review the final diff.

## Verification

Passed `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run verify:ui` and `npm run check:design` from `web/`.

Browser checks covered both themes and four viewport sizes. The initial browser run identified a shared light-theme action-text contrast issue and a small navigation target. Both were corrected and the browser checks passed on rerun.
