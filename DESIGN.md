---
{
  "version": "alpha",
  "name": "Tanaw",
  "description": "A public-statistics briefing for Philippine household prices and regional economic comparisons.",
  "colors": {
    "page-light": "#eaf1f7",
    "panel-light": "#ffffff",
    "raised-light": "#dfe8ef",
    "text-light": "#152330",
    "muted-light": "#526473",
    "primary-light": "#1a6896",
    "success-light": "#276443",
    "warning-light": "#6950a1",
    "alert-light": "#a93932",
    "page-dark": "#0b0c0e",
    "panel-dark": "#111820",
    "raised-dark": "#1b2631",
    "text-dark": "#eaf1f7",
    "muted-dark": "#afbfcd",
    "primary-dark": "#9fd4f2",
    "success-dark": "#8ed0a1",
    "warning-dark": "#c4afff",
    "alert-dark": "#ffada3",
    "hero-panel-light": "#152330",
    "hero-ink-light": "#eaf1f7",
    "hero-muted-light": "#bfcedb",
    "hero-frame-light": "#7294aa",
    "hero-accent-light": "#f25c1f",
    "hero-panel-dark": "#152330",
    "hero-ink-dark": "#eaf1f7",
    "hero-muted-dark": "#bfcedb",
    "hero-frame-dark": "#7294aa",
    "hero-accent-dark": "#f25c1f",
    "action-light": "#f25c1f",
    "action-ink-light": "#0b0c0e",
    "action-text-light": "#963609",
    "action-dark": "#f25c1f",
    "action-ink-dark": "#0b0c0e",
    "action-text-dark": "#f25c1f"
  },
  "typography": {
    "body": {
      "fontFamily": "Geist, Arial, sans-serif"
    },
    "utility": {
      "fontFamily": "Geist Mono, monospace"
    },
    "sparkline": {
      "fontFamily": "Datatype, sans-serif"
    },
    "display": {
      "fontFamily": "Georgia, Times New Roman, serif"
    }
  },
  "rounded": {
    "card": "16px",
    "control": "12px",
    "pill": "999px"
  },
  "spacing": {
    "page-max": "80rem",
    "page-phone": "1rem",
    "page-desktop": "1.5rem",
    "section-gap": "2.5rem"
  },
  "components": {
    "Panel": {
      "rounded": "16px"
    },
    "Select": {
      "rounded": "12px"
    },
    "Chip": {
      "rounded": "999px"
    }
  }
}
---
# Tanaw design system

## Overview

The user selected **Tanaw** as the product name on 16 November 2026. The brand foundation and proposed identity are recorded in [docs/brand/tanaw.md](docs/brand/tanaw.md). The current UI refinement applies the Pitch Black, Arctic Blue, Cool White, and Ember Orange direction across the runtime. The home hero introduces the brand; the dashboard and other routes prioritize data exploration.

The interface is a public-statistics briefing for people checking how prices affect Philippine households. The signature is a viewfinder around one dated national observation. Neutral black and cool white surfaces continue into the charts, forms, and navigation. Ember Orange marks the observation and plain-language briefing; it does not encode price direction.

This is a product interface across CPI, comparison, calculator, and about routes. Keep navigation, geography names, chart controls, and source disclosure familiar. The compact home hero links directly into exploration. Avoid decorative imagery, ticker-like animation, ornamental numbering, and visual cues that imply live market data.

The product serves Philippine data readers in English. Use en-PH for household amounts. Observation periods are calendar strings; provenance timestamps explicitly identify UTC. No Japan-market or Japanese-locale scope is established. The calculator estimates a basket, not a payment or financial recommendation. There are no accounts, remote edits, or destructive product operations.

The root README, docs/architecture.md, exported data contracts, existing components, and inspected screenshots are the available product evidence. No maintained PRD or earlier design guide was present at the time of this pass.

Runtime tokens remain owned by web/src/app/globals.css. This file mirrors their accepted values and explains use. It does not generate a second stylesheet. Run npm run check:design from web/ to check light/dark values against CSS. UX-CONTRACT.md owns behavior.

## Colors

Arctic Blue identifies chart emphasis, links, selection, and focus. The legacy --blue variable is the shared blue accent adapter. Red and green describe positive and negative price changes; text and signed values carry the meaning as well. They do not mean a payment succeeded or failed. Violet is the comparison-series accent; Ember Orange marks the latest observation and primary actions. Keep categorical series colors stable through the shared chart metadata.

Light and dark palettes map the same roles. Muted text remains legible against page, panel, and raised surfaces. Forced-colors mode keeps native controls and scrollbars operable. Color contrast checks read computed browser styles instead of duplicated hex values.

| Documented color prefix | CSS variable | Tailwind adapter | Consumers |
| --- | --- | --- | --- |
| page | --bg | surface, page | page shell |
| panel | --surface | panel | Panel, cards, menus |
| raised | --surface-2 | raised | segmented controls, tooltips |
| text | --text | ink | headings, numbers, fields |
| muted | --text-muted | muted | captions, supporting copy |
| primary | --blue | accent, institutional | focus, links, main series |
| success | --green | green | negative price-change values |
| warning | --orange | signal | comparison line |
| alert | --red | alert | positive price-change values, error text |

Each prefix has light and dark values in frontmatter. The explicit dark selector and automatic dark media rule use the same values. Scrollbar thumb, track, hover, and active roles derive from these runtime variables; they are not independent palette literals.

## Typography

Geist carries page copy, controls, and tabular financial numbers. The system Georgia italic is reserved for the hero phrase "Closer to home." No font download is added. Geist Mono is for technical metadata and timestamps. Datatype is a decorative sparkline face, never a substitute for accessible values or prose. These roles already exist in app/layout.tsx and the Tailwind font adapters.

Use sentence case, concrete action names, and readable category labels. Page titles scale from 28 to 40px; section headings are 22px; panel headings are 17px; controls and tables use 13 to 14px; captions use 12px with a 1.35 line height. National values use 32px on phones and 40px on wider screens. The latest hero observation uses 44px on phones and 80px on desktop. Keep units and comparison dates next to the value.

## Layout

Content uses the existing 80rem maximum with 16px phone and 24px wider-screen side padding. Sections have a 40px vertical gap. Two-column chart panels start at the existing large breakpoint; national indicator cards form a compact two-column grid on phones; chart panels stack. Header navigation uses a second row on narrow screens and one row when space permits.

The document owns page scrolling. Only bounded regional tables and wide comparison tables own internal scrolling. Never constrain the shared route shell to a viewport height to make one table fit. Chart parents reserve actual heights before measurement. Geography labels can wrap or shrink without widening the page.

## Elevation & Depth

Use tonal surfaces and one subtle border for resting cards. Shadows belong to temporary menus and the selected segmented-control thumb. The sticky navigation keeps its existing translucent surface. Avoid shadows on every table row or hover scaling that moves data.

## Shapes

Cards use a 16px radius, selects use 12px, and choice chips and metric controls use pill geometry. Borders are quiet; focus outlines are explicit. Icons are small inline SVGs or familiar chart-action glyphs with accessible names.

## Components

Panel owns card structure. Chip owns toggle semantics. SegmentedControl owns a single metric choice and arrow-key movement. ChartMenu owns chart-action focus, disabled items, busy presentation, dismissal, and viewport bounds. EmptyState owns explanation and an optional recovery action.

Native selects use the shared .select class. Their option popup is deliberately owned by the browser/OS; do not promise authored popup width, geometry, or locale across platforms. Periods are native select options displaying calendar months, not date-time pickers.

Enabled actions have hover, focus, active, and pointer feedback. Disabled actions remain visible and cannot run. Chart PNG actions keep a fixed trigger footprint while busy and report failure beside the chart. Menus restore trigger focus after Escape or an action; Tab leaves naturally. Keyboard users can reach internal table scrollers.

Keep public exploration filters in the URL. Keep household amounts in component memory, outside URLs and persistent storage. Empty comparisons offer a reset path. Preserve readable missing-data explanations instead of fabricated zero values.

Use short state feedback, not decorative motion. Existing reduced-motion CSS disables nonessential animation. New loading treatments reserve chart geometry; existing explicitly chosen chart skeletons remain part of this established dashboard.

## Do's and Don'ts

- Keep the national overview labeled national when a region is selected for comparison.
- Keep table headers and units available while reading values; expose sorting on a real labeled header button.
- Make horizontal table scrolling obvious on mobile and preserve every column.
- Use the same reset and download vocabulary across features.
- Do not present South Korea as an ASEAN member; the comparison screen covers regional peers.
- Do not add an API, UI library, custom dropdown, downloaded font, or token-generation framework for this design pass.

## UI refinement decisions

| Previous discrepancy | Resolution |
| --- | --- |
| Hero used Tanaw colors while all other routes used neutral gray and blue | Shared runtime tokens now carry the Tanaw palette in both themes. |
| Home had two h1 headings and a nonfocusable exploration anchor | Hero owns h1; dashboard and section anchors accept keyboard focus. |
| Mobile hero observation used desktop dimensions | Compact horizontal observation on phones; purchasing-power example appears at every width. |
| Hero baseline and marker resembled an unscaled chart | Removed the decorative scale; the observation uses a dated value and a computed basket example. |
| Budget scaled amounts on every keystroke | Commit spending changes on blur or Enter; preserve basket proportions while typing. |

The hero palette roles are mirrored through premium-ui.json, including the inverse observation text and background. The latest hero snapshot is independent of historical dashboard filters. Observation periods remain beside values. The dashboard explicitly labels its national summary and regional comparison scope.

## Weekly briefing redesign

The opening national YoY chart takes two-thirds of desktop width and the viewfinder one-third. On phones the observation and national basket estimate precede the chart. Both use the latest valid annual comparison, independently of exploration filters. Gaps remain gaps. Regional map and ranked table precede categories; the table comes first on phones. Region buttons share URL-backed selection with the map. Ember marks the latest point, basket, and actions; violet distinguishes peers. Existing system/light/dark controls remain available.

The homepage leads with a calculated plain-language annual price comparison and the change from the previous month’s annual rate. The national chart defaults to 12 calendar months with full history available. Long-term index and category trend views are optional disclosures. Explain annual change, monthly change, and the 2018 index beside exploration; never describe regional indices as relative living costs.

## Ember action accents

Ember Orange now owns primary buttons, active navigation, selected metric controls, and disclosure accents. `--action` is the filled background; `--action-ink` supplies dark button text in both themes. `--action-text` uses a darker burnt orange on light surfaces. Blue still owns data series, geographic selection, and keyboard focus. These tokens are mirrored in frontmatter and premium-ui.json.
