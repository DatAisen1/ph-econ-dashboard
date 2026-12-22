# Architecture and ownership

## Data flow

World Bank and PSA -> dlt ingestion -> DuckDB raw tables -> dbt staging and marts -> Python JSON exporter -> Next.js pages -> interactive charts.

- `ingestion/` owns network requests, source-specific parsing, retries, and raw loading.
- `transform/` owns warehouse transformations and data tests. Reference CSVs live in root `seeds/`.
- `export/` owns browser-facing shapes and ordering. `web/public/data/` contains generated, committed JSON.
- `scripts/materialize_all.py` is the canonical command for scheduled and manual refreshes.
- `orchestration/` provides Dagster scheduling over the same underlying sources, models, and exporter.
- `staging/` retains the earlier pandas staging implementation and tests. It is outside the daily refresh path and remains until external callers are checked.

## Frontend

The root route presents the Tanaw landing page. The CPI dashboard lives at `/dashboard`, with links to the comparison and calculator routes. The landing illustration is decorative and contains no measured data.

- `src/app/` composes routes and validates imported data at the server boundary.
- `src/features/cpi/` owns dashboard filters, KPI presentation, commodity charts, regional map, and comparison table.
- `src/features/compare/` owns international comparisons.
- `src/features/calculator/` owns household basket editing and results.
- `src/components/ui/` contains shared visual primitives. Site navigation, theme controls, and provenance remain in `src/components/`.
- `src/lib/` contains pure calculations, data contracts, formatting, and shared browser utilities.

Keep economic calculations independent of React and chart libraries. `periods.ts` owns month shifting and date indexing. YoY uses the same calendar month one year earlier; MoM uses the preceding calendar month. Missing comparison months produce unavailable values rather than substitute periods. The YoY KPI delta compares the current YoY with the preceding month's YoY.

Commodity rows cross the server/client boundary as a shared column list and value arrays, then decode once in the receiving client. The readable JSON export contract stays unchanged. A round-trip check compares every current commodity record.

The dashboard owns the computed overview and passes it into KPI presentation. PNG conversion code loads only when requested. Do not add a live backend or new state framework without a measured need.

## Verification and design

CI exercises an isolated fixture pipeline and runs the production frontend checks. Browser checks cover four routes, four viewport sizes, both themes, global filter/reset behavior, calculator input, overflow, runtime errors, and computed theme contrast. UI screenshots are review artifacts, not application assets.

The top-level geography and measure controls synchronize the category charts and regional views. The national overview remains explicitly national; the trend compares the selected region with the Philippines. Card-level controls remain available near their charts.

Treat the warehouse, raw snapshots, dbt target, node_modules, and .next as generated artifacts. Preserve user work when cleaning directories. Do not run fixture scripts against the live warehouse.
