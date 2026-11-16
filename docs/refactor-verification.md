# Refactor verification

Verified 16 November 2026 against the local working tree.

## Changes

Components now live under CPI, comparison, and calculator features, with shared visual primitives under `components/ui`. Setup and ownership are documented in the root README and `docs/architecture.md`.

The refresh command uses the active Python interpreter for ingestion and dbt, includes CPI weights, builds/tests dbt before export, and resolves the root seed directory. The country reference seed has a distinct name from the country dimension model. Dagster now declares the weights ingestion and correct export dependency keys.

CPI calculations compare calendar months, including missing-month handling. The YoY KPI delta compares the preceding month's YoY. The dashboard computes its overview once and the map caches geometry paths separately from data and hover changes. PNG conversion loads when requested.

Commodity data crosses the server/client boundary as columns plus value arrays. The readable JSON exports remain the data contract. A real-data round-trip test compares every commodity record.

Global geography and measure controls sit at the top of the dashboard. The mobile navigation wraps into two rows. Trend charts have an explicit responsive height; panels shrink without widening the page. Dark-theme blue and red text colors pass the computed-color checks against the audited backgrounds.

## Checks completed

- Frontend regression assertions, including missing periods, zero baselines, previous YoY, basket calculations, and full commodity payload round-trip.
- TypeScript check and production build for all four routes.
- ESLint.
- Isolated pipeline ingestion suites: World Bank 3, PSA CPI 5, PSA weights 6, JSON-stat decoder 3, export transforms 10.
- Isolated dbt build: 2 seeds, 7 models, 29 data tests, all passing.
- All four JSON data exports from the fixture warehouse and Dagster graph validation.
- Screenshots for four routes, four viewports, and both themes. Mobile and desktop home screenshots inspected directly.
- No horizontal page overflow at widths 360, 390, and 768 across all four routes; mobile touch-target checks pass.
- Browser filter synchronization, keyboard metric navigation, reset, calculator input/reset, and CSV/PNG downloads.
- No uncaught browser runtime errors during the checked routes and interactions.

## Performance evidence

The home document's decoded HTML size changed from 2,363,795 to 1,237,424 bytes, a 47.7% reduction. This measures the browser's decoded navigation response, not compressed network transfer. The first run used 104 monthly records, while the final data snapshot contains 106, so the reduction occurred despite a slightly larger dataset.

Initial decoded script resources changed from 1,081,452 to 1,071,938 bytes. Timing samples varied enough that no latency improvement is claimed. The confirmed gains are reduced serialized data, deferred PNG code, and eliminated repeated work.

To sample the production build again, run `node scripts/benchmark_ui.cjs` from `web/`. It starts its own server on port 3101 and closes it afterward. Pass an output JSON path to retain samples.

## Limits

The fixture verification mocks external HTTP responses. It validates parsing/loading, warehouse transformations, exports, and graph wiring; it does not establish current live API availability. The GitHub workflows were edited and checked locally, but were not dispatched or published. GitHub token permissions were left unchanged. Existing pandas staging remains until external callers are established.
