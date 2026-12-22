# Implementation plan

1. Move the existing CPI route content to `/dashboard` and make `/` the landing page. Preserve dashboard data validation and calculations.
2. Build the landing page using existing design tokens and a local SVG illustration. Add responsive styles and links to existing routes.
3. Update shared navigation so CPI points to `/dashboard` and the Tanaw brand points to `/`. Preserve existing filter URL behavior on the dashboard.
4. Update browser checks for the new route and landing page. Run frontend tests, lint, type checking and build, then browser verification where available.
5. Update the interaction contract and architecture notes to reflect the route change. Report results and limitations.

No data refresh, dependency changes or deployment are included.
