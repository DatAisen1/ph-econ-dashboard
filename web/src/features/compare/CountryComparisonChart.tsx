"use client";

import { useState } from "react";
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
import type { CountryComparisonRow } from "@/lib/types";
import { downloadCsv } from "@/lib/chartExport";
import { usePngExport } from "@/lib/useChartExport";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import type { IndicatorMetadata } from "@/lib/indicatorMetadata";
import {
  AXIS_TICK,
  BRUSH_PROPS,
  CHART_MARGIN,
  CURSOR_STYLE,
  GRID_STROKE,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
} from "@/lib/chartStyles";
import ChartMenu from "@/components/ui/ChartMenu";

// Fixed palette per country so a given country is always the same color
// across indicators - consistency matters more here than aesthetic
// variety, since the person comparing charts needs PHL to mean the same
// thing every time they see it. Hues come from the --country-* tokens in
// globals.css: categorical colors kept clear of the semantic red/green
// price-change colors and the ember action color.
export const COUNTRY_COLORS: Record<string, string> = {
  PHL: "var(--country-phl)",
  IDN: "var(--country-idn)",
  THA: "var(--country-tha)",
  VNM: "var(--country-vnm)",
  KOR: "var(--country-kor)",
};

// Dash patterns back up the hues so series stay separable for
// color-blind readers and where lines overlap. PHL stays solid.
const COUNTRY_DASHES: Record<string, string | undefined> = {
  PHL: undefined,
  IDN: "7 3",
  THA: "2 3",
  VNM: "9 3 2 3",
  KOR: "4 4",
};

export const COUNTRY_NAMES: Record<string, string> = {
  PHL: "Philippines",
  IDN: "Indonesia",
  THA: "Thailand",
  VNM: "Vietnam",
  KOR: "South Korea",
};

export default function CountryComparisonChart({
  series,
  indicatorId,
  indicatorMetadata,
  selectedCountries,
}: {
  series: CountryComparisonRow[];
  indicatorId: string;
  indicatorMetadata: IndicatorMetadata;
  selectedCountries: string[];
}) {
  const { containerRef, isExporting, exportError, handlePngExport } = usePngExport(`ph-compare-${indicatorId}.png`);
  const reduceMotion = usePrefersReducedMotion();
  const [range, setRange] = useState<"recent" | "all">("recent");

  const latestYear = series.at(-1)?.year ?? 0;
  const chartSeries = range === "recent"
    ? series.filter((row) => row.year >= latestYear - 9)
    : series;

  const countryCodes = selectedCountries.filter((code) =>
    chartSeries.some((row) => row[code] !== undefined)
  );

  return (
    <div>
      <div className="mb-2 flex items-center justify-end gap-2">
        {exportError && (
          <span role="status" className="text-xs text-alert">{exportError}</span>
        )}
        <ChartMenu
              busy={isExporting}
          label="Country comparison chart actions"
          items={[
            { label: "Download CSV", onSelect: () => downloadCsv(`ph-compare-${indicatorId}.csv`, series) },
            { label: isExporting ? "Exporting..." : "Download PNG", onSelect: handlePngExport, disabled: isExporting },
          ]}
        />
      </div>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="tnum text-xs text-muted">
          {indicatorMetadata.frequency} observations &middot; {indicatorMetadata.unit}
        </p>
        <label className="flex items-center gap-2">
          <span className="caption">Time window</span>
          <select
            value={range}
            onChange={(event) => setRange(event.target.value as "recent" | "all")}
            className="select"
          >
            <option value="recent">Recent comparison ({latestYear - 9}-{latestYear})</option>
            <option value="all">Full history ({series[0]?.year}-{latestYear})</option>
          </select>
        </label>
      </div>

      {countryCodes.length === 0 && <p className="text-sm text-muted py-8">Select at least one country to compare.</p>}

      {indicatorId === "FP.CPI.TOTL.ZG" && range === "recent" && countryCodes.length > 0 && (
        <p className="text-xs text-muted mb-3">
          The chart defaults to the latest 10 years for a readable current comparison. Full history remains available; it includes Indonesia&apos;s valid 1966 inflation observation of 1,136.3%.
        </p>
      )}

      <div
        ref={containerRef}
        className="w-full h-72 sm:h-96"
        role="img"
        aria-label={`${indicatorMetadata.chartTitle} Line chart comparing ${countryCodes.map((code) => COUNTRY_NAMES[code] ?? code).join(", ")}, ${chartSeries[0]?.year} to ${latestYear}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartSeries} margin={CHART_MARGIN}>
            <CartesianGrid stroke={GRID_STROKE} vertical={false} />
            <XAxis
              dataKey="year"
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
            />
            <Tooltip
              cursor={CURSOR_STYLE}
              formatter={(value) => (typeof value === "number" ? value.toFixed(1) : "No data")}
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
            />
            <Legend wrapperStyle={{ fontFamily: "var(--font-sans)", fontSize: 13 }} />
            {countryCodes.map((code) => (
              <Line
                key={code}
                type="monotone"
                dataKey={code}
                name={COUNTRY_NAMES[code] ?? code}
                stroke={COUNTRY_COLORS[code]}
                strokeWidth={code === "PHL" ? 2.5 : 2}
                strokeDasharray={COUNTRY_DASHES[code]}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={false}
                connectNulls
                isAnimationActive={!reduceMotion}
              />
            ))}
            <Brush dataKey="year" {...BRUSH_PROPS} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}