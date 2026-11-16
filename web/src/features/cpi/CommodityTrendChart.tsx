"use client";

import { indexByDate, shiftMonths } from "@/lib/periods";
import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Brush,
} from "recharts";
import { usePngExport } from "@/lib/useChartExport";
import { downloadCsv } from "@/lib/chartExport";
import {
  COMMODITY_LABELS,
  COMMODITY_SHORT_LABELS,
  DIVISION_COLORS,
  DIVISION_KEYS,
  type DivisionKey,
} from "@/lib/commodities";
import { useIsSmallScreen, usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { formatDateLabel } from "@/lib/format";
import {
  AXIS_TICK,
  BRUSH_PROPS,
  CHART_MARGIN,
  CURSOR_STYLE,
  GRID_STROKE,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  yearlyTicks,
} from "@/lib/chartStyles";
import Chip from "@/components/ui/Chip";
import ChartMenu from "@/components/ui/ChartMenu";
import type { PhCommodityRecord } from "@/lib/types";
import { useDashboardFilters } from "@/features/cpi/DashboardFilters";
import EmptyState from "@/components/ui/EmptyState";

const ALL_ITEMS = "0 - ALL ITEMS";
// More than ~5 simultaneous lines becomes unreadable spaghetti - cap the
// selection and say so rather than silently degrading.
const MAX_DIVISIONS = 5;

// Divisions a first-time visitor most plausibly cares about.
const DEFAULT_DIVISIONS: DivisionKey[] = [
  "01 - FOOD AND NON-ALCOHOLIC BEVERAGES",
  "04 - HOUSING, WATER, ELECTRICITY, GAS, AND OTHER FUELS",
  "07 - TRANSPORT",
];

function numericValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

// Renders controls + chart only - the section heading lives in the
// parent Panel (dashboard card layout).
export default function CommodityTrendChart({
  data,
  regions,
}: {
  data: PhCommodityRecord[];
  regions: string[];
}) {
  const { containerRef, isExporting, exportError, handlePngExport } = usePngExport("ph-cpi-commodity-trend.png");
  const isSmallScreen = useIsSmallScreen();
  const reduceMotion = usePrefersReducedMotion();
  const { selectedRegion, metric, setSelectedRegion } = useDashboardFilters();
  const activeRegion = selectedRegion ?? "PHILIPPINES";
  const uniqueRegions = [...new Set(regions)];
  const [divisions, setDivisions] = useState<DivisionKey[]>(DEFAULT_DIVISIONS);

  const geoRows = useMemo(
    () => data.filter((row) => row.geolocation_name === activeRegion),
    [data, activeRegion],
  );

  // Wide rows for Recharts: one per date, short-label keys. YoY needs
  // the row 12 months back, MoM one back - rows are chronological in
  // the export. Months where every selected series is null are dropped
  // so the line starts when data exists (the first 12 YoY rows, e.g.).
  const chartData = useMemo(() => {
    const keys = [ALL_ITEMS, ...divisions] as const;
    const byDate = indexByDate(geoRows);
    const rows = geoRows.map((row) => {
      const comparison =
        metric === "yoy" ? byDate.get(shiftMonths(row.date, -12)) :
        metric === "mom" ? byDate.get(shiftMonths(row.date, -1)) :
        undefined;
      const out: Record<string, string | number | null> = { date: row.date };
      for (const key of keys) {
        const label = key === ALL_ITEMS ? "All items" : COMMODITY_SHORT_LABELS[key];
        const current = numericValue(row[key]);
        const previous = comparison ? numericValue(comparison[key]) : null;
        out[label] =
          metric === "index"
            ? current
            : current === null || previous === null || previous === 0
              ? null
              : ((current - previous) / previous) * 100;
      }
      return out;
    });
    return rows.filter((row) =>
      keys.some((key) => {
        const label = key === ALL_ITEMS ? "All items" : COMMODITY_SHORT_LABELS[key];
        return typeof row[label] === "number";
      }),
    );
  }, [geoRows, divisions, metric]);

  const ticks = useMemo(() => yearlyTicks(chartData.map((row) => String(row.date))), [chartData]);

  function toggleDivision(key: DivisionKey) {
    setDivisions((current) => {
      if (current.includes(key)) {
        return current.length === 1 ? current : current.filter((item) => item !== key);
      }
      return current.length >= MAX_DIVISIONS ? current : [...current, key];
    });
  }

  const metricLabel = metric === "index" ? "CPI index" : metric === "yoy" ? "year-over-year" : "month-over-month";

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Categories to show">
          {DIVISION_KEYS.map((key) => (
            <Chip
              key={key}
              label={isSmallScreen ? COMMODITY_SHORT_LABELS[key] : COMMODITY_LABELS[key]}
              active={divisions.includes(key)}
              color={DIVISION_COLORS[key]}
              disabled={!divisions.includes(key) && divisions.length >= MAX_DIVISIONS}
              onClick={() => toggleDivision(key)}
            />
          ))}
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <label className="flex min-w-0 items-center gap-2">
          <span className="caption">Geography</span>
          <select
            value={activeRegion}
            onChange={(event) => setSelectedRegion(event.target.value)}
            className="select min-w-0 max-w-full"
          >
            {uniqueRegions.map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
          </select>
        </label>
        <div className="flex min-w-0 items-center gap-2">
          {exportError && (
            <span role="status" className="text-xs text-alert">{exportError}</span>
          )}
          <ChartMenu
              busy={isExporting}
            label="Category trends chart actions"
            items={[
              { label: "Download CSV", onSelect: () => downloadCsv("ph-cpi-commodity-trend.csv", chartData) },
              { label: isExporting ? "Exporting..." : "Download PNG", onSelect: handlePngExport, disabled: isExporting || chartData.length === 0 },
            ]}
          />
        </div>
      </div>

      {chartData.length === 0 ? (
        <EmptyState
          title="No data for this selection"
          message={`The PSA has not published ${metricLabel} commodity data for ${activeRegion}.`}
        />
      ) : (
        <>
          <div
            ref={containerRef}
            className="w-full h-72 sm:h-96"
            role="img"
            aria-label={`${metric === "index" ? "Category CPI index" : `Category ${metricLabel} change`} over time for ${activeRegion}, with an all-items reference line.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={CHART_MARGIN}>
                <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                <XAxis
                  dataKey="date"
                  ticks={ticks}
                  tickFormatter={(value: string) => value.slice(0, 4)}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                />
                <YAxis
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  domain={["auto", "auto"]}
                  width={44}
                  tickFormatter={(value: number) => (metric === "index" ? String(value) : `${value}%`)}
                />
                <Tooltip
                  cursor={CURSOR_STYLE}
                  labelFormatter={(value) => formatDateLabel(String(value))}
                  formatter={(value) =>
                    typeof value === "number"
                      ? metric === "index" ? value.toFixed(1) : `${value.toFixed(1)}%`
                      : "No data"
                  }
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                />
                <Legend wrapperStyle={{ fontFamily: "var(--font-sans)", fontSize: 13 }} />
                <Line
                  type="monotone"
                  dataKey="All items"
                  stroke="var(--blue)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="5 4"
                  dot={false}
                  connectNulls
                  isAnimationActive={!reduceMotion}
                />
                {divisions.map((key) => (
                  <Line
                    key={key}
                    type="monotone"
                    dataKey={COMMODITY_SHORT_LABELS[key]}
                    name={COMMODITY_LABELS[key]}
                    stroke={DIVISION_COLORS[key]}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    dot={false}
                    connectNulls
                    isAnimationActive={!reduceMotion}
                  />
                ))}
                <Brush dataKey="date" {...BRUSH_PROPS} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="tnum mt-3 text-xs text-muted">
            {metric === "index" ? "2018 = 100" : "%"} &middot; {activeRegion}
          </p>
        </>
      )}
    </>
  );
}
