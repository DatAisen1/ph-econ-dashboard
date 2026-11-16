"use client";

import { shiftMonths } from "@/lib/periods";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { usePngExport } from "@/lib/useChartExport";
import { COMMODITY_LABELS, COMMODITY_SHORT_LABELS, DIVISION_KEYS } from "@/lib/commodities";
import { categoryNote } from "@/lib/plainLanguage";
import { useIsSmallScreen, usePrefersReducedMotion } from "@/lib/useMediaQuery";
import {
  AXIS_TICK,
  GRID_STROKE,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
} from "@/lib/chartStyles";
import ChartMenu from "@/components/ui/ChartMenu";
import SegmentedControlMetric from "@/components/ui/SegmentedControlMetric";
import type { PhCommodityRecord } from "@/lib/types";
import { useDashboardFilters } from "@/features/cpi/DashboardFilters";
import EmptyState from "@/components/ui/EmptyState";

// Chart rows display the full label; on narrow screens the Y-axis shows
// the short label instead. Reverse map: display label -> short label.
const SHORT_BY_LABEL: Record<string, string> = Object.fromEntries(
  DIVISION_KEYS.map((key) => [COMMODITY_LABELS[key], COMMODITY_SHORT_LABELS[key]]),
);

function numericValue(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export default function CommodityBreakdownChart({
  data,
  regions,
}: {
  data: PhCommodityRecord[];
  regions: string[];
}) {
  const { containerRef, isExporting, exportError, handlePngExport } = usePngExport("ph-cpi-commodity-breakdown.png");
  const isSmallScreen = useIsSmallScreen();
  const reduceMotion = usePrefersReducedMotion();
  const { selectedRegion, metric, setSelectedRegion, setMetric } = useDashboardFilters();
  const activeRegion = selectedRegion ?? "PHILIPPINES";
  const uniqueRegions = [...new Set(regions)];

  const commodityKeys = useMemo(
    () => DIVISION_KEYS.filter((key) => data.some((row) => key in row)),
    [data],
  );
  const latestDate = data.reduce((latest, row) => (row.date > latest ? row.date : latest), "");
  const chartData = useMemo(() => {
    const rowIndex = data.findIndex(
      (item) => item.date === latestDate && item.geolocation_name === activeRegion,
    );
    const row = rowIndex >= 0 ? data[rowIndex] : undefined;
    const comparisonYoyDate = shiftMonths(latestDate, -12);
    const comparisonMomDate = shiftMonths(latestDate, -1);
    const comparisonYoy = data.find((item) => item.date === comparisonYoyDate && item.geolocation_name === activeRegion);
    const comparisonMom = data.find((item) => item.date === comparisonMomDate && item.geolocation_name === activeRegion);
    const rows = commodityKeys.map((key) => {
        const current = numericValue(row?.[key]);
        const previousYoy = numericValue(comparisonYoy?.[key]);
        const previousMom = numericValue(comparisonMom?.[key]);
        const yoy = current === null || previousYoy === null || previousYoy === 0 ? null : ((current - previousYoy) / previousYoy) * 100;
        const mom = current === null || previousMom === null || previousMom === 0 ? null : ((current - previousMom) / previousMom) * 100;
        return { name: COMMODITY_LABELS[key], value: metric === "index" ? current : metric === "yoy" ? yoy : mom, index: current, yoy, mom };
      });
    return rows
      .filter((item) => item.value !== null)
      .sort((a, b) => (b.value as number) - (a.value as number));
  }, [activeRegion, commodityKeys, data, latestDate, metric]);

  // "What to notice" in one sentence, generated from the same sorted
  // rows the chart draws.
  const note = useMemo(() => categoryNote(chartData, metric), [chartData, metric]);

  // Bars carry meaning, not one flat blue: the highest bar is accented,
  // everything else stays quiet. When viewing YoY/MoM, up is red and
  // down is green (same direction semantics as the KPI pills).
  function barFill(item: (typeof chartData)[number]): string {
    if (metric === "index") return "var(--blue)";
    if (item.value === null) return "var(--text-muted)";
    return (item.value as number) >= 0 ? "var(--red)" : "var(--green)";
  }

  // If one category towers over the rest (Alcohol & tobacco reaches
  // ~190), the axis stays honest and we say so instead of truncating.
  const outlierNote = useMemo(() => {
    if (metric !== "index" || chartData.length < 3) return null;
    const sorted = chartData.map((item) => item.value as number).sort((a, b) => b - a);
    return sorted[0] > sorted[1] * 1.3
      ? `${chartData[0].name} sits far above the other categories; the axis stays to scale, so smaller differences compress.`
      : null;
  }, [chartData, metric]);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControlMetric value={metric} onChange={setMetric} />
          <span className="tnum text-xs text-muted">{metric === "index" ? "Index (2018 = 100)" : "%"} &middot; {latestDate}</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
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
          <ChartMenu
              busy={isExporting}
            label="Category breakdown chart actions"
            items={[
              { label: isExporting ? "Exporting..." : "Download PNG", onSelect: handlePngExport, disabled: isExporting || chartData.length === 0 },
            ]}
          />
        </div>
      </div>

      {exportError && (
        <p role="status" className="mb-2 text-xs text-alert">{exportError}</p>
      )}

      {note && <p className="caption mb-3">{note}</p>}

      {chartData.length === 0 ? (
        <EmptyState
          title="No data for this selection"
          message={`The PSA has not published ${metric === "index" ? "CPI index" : metric === "yoy" ? "year-over-year" : "month-over-month"} data for ${activeRegion} in ${latestDate}.`}
        />
      ) : (
        <>
          <div
            ref={containerRef}
            className="w-full h-96 sm:h-[29rem]"
            role="img"
            aria-label={`${metric === "index" ? "Category CPI index levels" : metric === "yoy" ? "Category year-over-year changes" : "Category month-over-month changes"} for ${activeRegion} in ${latestDate}, sorted highest to lowest. Highest: ${chartData[0].name} at ${(chartData[0].value as number).toFixed(1)}. See the table below for all values.`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 8, right: 24, bottom: 8, left: 12 }}
              >
                <CartesianGrid stroke={GRID_STROKE} horizontal={false} />
                <XAxis
                  type="number"
                  domain={["auto", "auto"]}
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={isSmallScreen ? 96 : 150}
                  tickFormatter={isSmallScreen ? (name: string) => SHORT_BY_LABEL[name] ?? name : undefined}
                  tick={{ ...AXIS_TICK, fill: "var(--text)" }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "var(--surface-2)", opacity: 0.5 }}
                  formatter={(value) => [Number(value).toFixed(1), metric === "index" ? "CPI index" : metric === "yoy" ? "YoY" : "MoM"]}
                  contentStyle={TOOLTIP_STYLE}
                  labelStyle={TOOLTIP_LABEL_STYLE}
                />
                <Bar dataKey="value" radius={[0, 6, 6, 0]} isAnimationActive={!reduceMotion}>
                  {chartData.map((item) => (
                    <Cell key={item.name} fill={barFill(item)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          {outlierNote && <p className="caption mt-2">{outlierNote}</p>}
          <p id="commodity-table-help" className="caption mt-4 sm:hidden">Scroll the table sideways to compare CPI, YoY and MoM.</p>
          <div className="table-scroll overflow-x-auto mt-2" role="region" aria-label="Category comparison table" aria-describedby="commodity-table-help" tabIndex={0}>
            <table className="w-full min-w-[520px] text-sm">
              <caption className="sr-only">CPI and changes for the 13 spending categories</caption>
              <thead>
                <tr className="caption text-left">
                  <th scope="col" className="py-2 pr-4 font-normal">Category</th>
                  <th scope="col" className="py-2 pr-4 text-right font-normal">CPI index</th>
                  <th scope="col" className="py-2 pr-4 text-right font-normal">YoY</th>
                  <th scope="col" className="py-2 text-right font-normal">MoM</th>
                </tr>
              </thead>
              <tbody>
                {chartData.map((item) => (
                  <tr key={item.name} className="border-t border-ink/6 transition-colors hover:bg-ink/4">
                    <td className="py-2.5 pr-4">{item.name}</td>
                    <td className="tnum py-2.5 pr-4 text-right">{item.index === null ? "No data" : item.index.toFixed(1)}</td>
                    <td className={`tnum py-2.5 pr-4 text-right ${item.yoy === null ? "text-muted" : item.yoy > 0 ? "text-alert" : "text-green"}`}>{item.yoy === null ? "No data" : `${item.yoy > 0 ? "+" : ""}${item.yoy.toFixed(1)}%`}</td>
                    <td className={`tnum py-2.5 text-right ${item.mom === null ? "text-muted" : item.mom > 0 ? "text-alert" : "text-green"}`}>{item.mom === null ? "No data" : `${item.mom > 0 ? "+" : ""}${item.mom.toFixed(1)}%`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tnum mt-3 text-xs text-muted">{metric === "index" ? "Index (2018 = 100)" : "%"} &middot; {activeRegion}</p>
        </>
      )}
    </>
  );
}
