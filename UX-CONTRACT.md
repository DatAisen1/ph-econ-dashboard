# Tanaw interaction contract

## Canonical UI map

| Capability | Canonical owner | Source of truth | Allowed variants | Verification |
| --- | --- | --- | --- | --- |
| Select/Listbox | Native select with globals.css .select | DESIGN.md and this contract | Native, platform-owned popup | scripts/verify_ui.mjs and scripts/verify_premium.mjs |
| Date | lib/periods.ts and calendar-month select | Export YYYY-MM values | Typed month selected through native select; no timezone conversion | scripts/test_metrics.cjs and scripts/verify_premium.mjs |
| Form | features/calculator/CalculatorView.tsx | Local household basket editor | Transient local numeric inputs; no remote submission | scripts/verify_ui.mjs |
| Scrollbar | app/globals.css | Runtime semantic colors, mirrored in DESIGN.md | Global baseline; table-scroll adds stable gutter only | scripts/verify_premium.mjs |

Table Selection, Toast, and CRUD capabilities do not apply. Country/category chips toggle chart series; they do not select table rows for bulk mutation. There is no save, delete, billing, authentication, or remote submission workflow. Use inline chart status rather than introducing a notification provider.

## Navigation and public filter state

The root route introduces Tanaw and links to the CPI dashboard at `/dashboard`. Its navigation links jump to the overview, tools, and methodology sections. The brand link returns to the landing page. Dashboard filters remain URL-backed on `/dashboard`.

The landing hero blends an interactive dotted map of the 18 PSA regions behind the introduction. Each region is a keyboard-focusable link showing its latest regional YoY CPI change from the exported snapshot. Mouse click, Enter, and Space open `/dashboard?region=<name>` directly. On touch, the first tap shows the region details with a "tap again" hint and a second tap on the same region opens the dashboard; tapping elsewhere or waiting clears the selection. Under reduced motion the map renders as a static dot field with no wave, parallax, or ripple. Dot shading is illustrative and carries no statistical meaning.

SiteHeader owns navigation and aria-current. Skip to content targets the main region on every route. Labels stay CPI, Compare, Calculator, and About.

useQueryState owns public filter URL updates and Back/Forward restoration. CPI accepts validated period, region, and metric values; unknown values safely fall back to the current national index view. Comparison accepts a known indicator and a comma-separated subset of supported economies. An explicit empty subset is a valid state with a recovery action. Reset filters clears only the route's known filter keys and preserves unrelated query parameters and the fragment.

The chart brush and annual-range control are local presentation state. They are not committed dataset selection. Household budget/category amounts are transient and must not appear in the URL or persistent storage. Changing region restores official spending shares, with an explicit note beside the control. Budget text is a draft until blur or Enter; commit rescales the existing proportions once. Zero or blank clears the basket; a negative amount shows an associated inline error and preserves the last valid basket. Calculator methodology is unchanged.

## Data interpretation

National KPI values remain national. Region filters change the comparison overlays and regional/category exploration. Index, YoY, and MoM keep the same names and meanings on all chart controls. YoY is calendar-year change; MoM is calendar-month change. Unavailable observations stay unavailable. Price changes use signed text in addition to color.

## Tables

Commodity categories and regional rows are small, explicitly bounded data sets. Render all 13 categories and all exported regions. Commodity tables scroll horizontally with a visible instruction and keyboard-reachable scroll region. Regional tables own a bounded vertical scroll region and show the row count. The active numeric header is a button and exposes aria-sort. Neither table constrains the page or calculator form height.

## Menus and downloads

ChartMenu is the shared owner for opening, focus, keyboard selection, disabled actions, busy state, outside dismissal, and viewport bounds. ArrowDown opens at the first enabled item; ArrowUp opens at the last. Home/End move within enabled items. Escape closes and restores focus. Tab leaves without trapping focus. Disabled export choices remain visible.

usePngExport prevents duplicate activation while conversion runs, reports failures beside the affected chart, preserves the page/filter state, and supports retry. A download request is not a server-side mutation. Failed export copy must not claim the file was saved. The fixed trigger size does not change while busy.

## Themes, locale, and recovery

Keep existing light, dark, and system preferences. Global focus and scroll styling inherit semantic tokens. Forced-colors mode uses system colors and leaves controls operable. Reduced motion disables decorative chart/export motion.

UI language is English. Household values use en-PH formatting. Calendar observation dates are YYYY-MM strings; the source refresh timestamp labels UTC explicitly. No locale selector or Japan-market behavior is introduced.

This is a read-only snapshot application with no live browser data API. The current snapshot stays usable after going offline once loaded. Do not invent queued writes, authentication/session states, or live refresh promises. Chart failures retain an inline retry boundary; no-series states provide an explanation and reset path.

The dashboard hero shows the latest national snapshot independently of dashboard filters. Explore the data and section links preserve query parameters and move focus to their named content targets. Dashboard periods are offered newest first. National indicators remain labeled national when comparing a region.

The latest briefing and marker use the same latest valid national annual comparison. Regional table buttons expose aria-pressed and update the shared geography filter; selected rows have a text label. No selection animation is required.

The homepage leads with a calculated plain-language annual price comparison and the change from the previous month’s annual rate. The national chart defaults to 12 calendar months with full history available. Long-term index and category trend views are optional disclosures. Explain annual change, monthly change, and the 2018 index beside exploration; never describe regional indices as relative living costs.
