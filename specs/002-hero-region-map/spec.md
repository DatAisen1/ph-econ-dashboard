# Interactive hero region map

## User story

As a visitor on the landing page, I want to explore the Philippine regions directly in the hero so I can see which areas have the highest recent inflation and jump into the dashboard for a chosen region.

## Acceptance criteria

- The dotted region map is blended into the hero section as a background layer instead of a boxed side panel.
- Hovering or focusing a region highlights it and shows a tooltip with the region name, latest year-over-year CPI change, and observation dates from the existing `ph_detail` snapshot. Missing values show as unavailable, never fabricated.
- Activating a region (click, Enter, or Space) navigates to `/dashboard?region=<psa_geolocation_name>`, which the dashboard already supports.
- Regions are keyboard reachable with visible focus; the tooltip does not block pointer interaction.
- The map remains decorative in color: dot shades carry no statistical meaning and are labeled as an illustration.
- Layout stays readable on mobile and desktop in both themes; the hero text keeps sufficient contrast over the map.

## Non-goals

- No new data sources, calculations, or changes to the browser data contract.
- No changes to the dashboard's own regional map or filters.
- No deployment.
