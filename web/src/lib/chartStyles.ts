// Shared Recharts styling - one source so every chart keeps identical
// chrome (ticks, grid, tooltip, cursor). Values come from the CSS design
// tokens, so both themes work without per-component overrides.

export const CHART_MARGIN = { top: 8, right: 16, bottom: 4, left: 0 } as const;

export const AXIS_TICK = {
  fontFamily: "var(--font-sans)",
  fontSize: 12,
  fill: "var(--text-muted)",
  fontVariantNumeric: "tabular-nums",
} as const;

// Gridlines: horizontal only, no axis lines, ~5% opacity.
export const GRID_STROKE = "var(--gridline)";
export const CURSOR_STYLE = {
  stroke: "var(--text-muted)",
  strokeOpacity: 0.4,
  strokeDasharray: "3 3",
} as const;

// Tooltip: dark glass surface, 12px radius, tabular numbers.
export const TOOLTIP_STYLE = {
  fontFamily: "var(--font-sans)",
  fontVariantNumeric: "tabular-nums",
  fontSize: 13,
  borderRadius: 12,
  border: "1px solid var(--border)",
  background: "color-mix(in srgb, var(--surface-2) 88%, transparent)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
  color: "var(--text)",
  padding: "8px 12px",
} as const;

export const TOOLTIP_LABEL_STYLE = { fontFamily: "var(--font-sans)", fontWeight: 600 } as const;

// Brush (range slider): slim, rounded, token-colored.
export const BRUSH_PROPS = {
  height: 20,
  stroke: "var(--border)",
  fill: "var(--surface-2)",
  travellerWidth: 6,
} as const;

// One label per year on monthly "YYYY-MM" series (Recharts' auto
// interval produces irregular gaps like 2018-12, 2020-01, 2021-02).
export function yearlyTicks(dates: string[]): string[] {
  return dates.filter((date, index) => date.endsWith("-01") || index === 0);
}
