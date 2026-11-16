"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Brush,
} from "recharts";
import type { PhDetailRecord } from "@/lib/types";
import { downloadCsv } from "@/lib/chartExport";
import { usePngExport } from "@/lib/useChartExport";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { computeChange, formatDateLabel } from "@/lib/format";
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
import ChartGradient from "@/components/ui/ChartGradient";
import ChartMenu from "@/components/ui/ChartMenu";

export default function CpiTrendChart({
  data,
  highlightKey,
}: {
  data: PhDetailRecord[];
  highlightKey?: string | null;
}) {
  const { containerRef, isExporting, exportError, handlePngExport } = usePngExport("ph-cpi-trend.png");
  const reduceMotion = usePrefersReducedMotion();

  const dates = useMemo(() => data.map((row) => row.date), [data]);
  const ticks = useMemo(() => yearlyTicks(dates), [dates]);

  // One-sentence summary for screen readers - the chart is never the
  // only way to read the trend.
  const summary = useMemo(() => {
    const first = data.find((row) => typeof row.PHILIPPINES === "number");
    const last = [...data].reverse().find((row) => typeof row.PHILIPPINES === "number");
    if (!first || !last) return "National CPI chart with no data.";
    const change = computeChange(
      last.PHILIPPINES as number,
      first.PHILIPPINES as number,
    );
    return `National CPI rose from ${(first.PHILIPPINES as number).toFixed(1)} in ${formatDateLabel(first.date)} to ${(last.PHILIPPINES as number).toFixed(1)} in ${formatDateLabel(last.date)}${change ? `, a ${change.percent.toFixed(1)}% change` : ""}.`;
  }, [data]);

  const showHighlight = highlightKey != null && highlightKey !== "PHILIPPINES";

  return (
    <div className="flex h-full flex-col">
      <div className="mb-2 flex items-center justify-end gap-2">
        {showHighlight && (
          <p className="mr-auto text-xs text-muted">
            <span style={{ color: "var(--orange)" }}>{"\u25CF"}</span> {highlightKey}{" "}
            <span className="mx-1">&middot;</span>
            <span style={{ color: "var(--blue)" }}>{"\u25CF"}</span> Philippines
          </p>
        )}
        {exportError && (
          <span role="status" className="text-xs text-alert">{exportError}</span>
        )}
        <ChartMenu
              busy={isExporting}
          label="CPI trend chart actions"
          items={[
            { label: "Download CSV", onSelect: () => downloadCsv("ph-cpi-trend.csv", data) },
            { label: isExporting ? "Exporting..." : "Download PNG", onSelect: handlePngExport, disabled: isExporting },
          ]}
        />
      </div>

      <div
        ref={containerRef}
        className="h-72 w-full sm:h-96"
        role="img"
        aria-label={`CPI trend chart. ${summary}`}
      >
        <span className="sr-only">{summary}</span>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={CHART_MARGIN}>
            <ChartGradient id="cpiNationalFill" color="var(--blue)" />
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
            />
            <Tooltip
              cursor={CURSOR_STYLE}
              labelFormatter={(value) => formatDateLabel(String(value))}
              formatter={(value) => (typeof value === "number" ? value.toFixed(1) : "No data")}
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
            />
            <Area
              type="monotone"
              dataKey="PHILIPPINES"
              name="Philippines (national)"
              stroke="var(--blue)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="url(#cpiNationalFill)"
              dot={false}
              connectNulls
              isAnimationActive={!reduceMotion}
            />
            {showHighlight && (
              <Line
                type="monotone"
                dataKey={highlightKey}
                name={highlightKey}
                stroke="var(--orange)"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                dot={false}
                connectNulls
                isAnimationActive={!reduceMotion}
              />
            )}
            <Brush dataKey="date" {...BRUSH_PROPS} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
