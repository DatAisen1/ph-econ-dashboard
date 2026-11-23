"use client";

import { useDashboardFilters } from "./DashboardFilters";
import { shiftMonths } from "@/lib/periods";
import { useMemo, useState } from "react";
import SegmentedControlMetric from "@/components/ui/SegmentedControlMetric";
import { regionalNote } from "@/lib/plainLanguage";
import type { PhDetailRecord, RegionGeoJson } from "@/lib/types";

type RegionalMetric = "index" | "yoy" | "mom";

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

function valueFor(
  data: PhDetailRecord[],
  region: string,
  date: string,
  metric: RegionalMetric,
): number | null {
  const index = data.findIndex((row) => row.date === date);
  if (index < 0) return null;
  const current = numeric(data[index][region]);
  if (current === null || metric === "index") return current;
  const comparisonDate = shiftMonths(date, metric === "yoy" ? -12 : -1);
  const comparison = numeric(data.find((row) => row.date === comparisonDate)?.[region]);
  if (comparison === null || comparison === 0) return null;
  return ((current - comparison) / comparison) * 100;
}

export default function RegionalComparisonTable({
  data,
  geojson,
  metric,
  onMetricChange,
}: {
  data: PhDetailRecord[];
  geojson: RegionGeoJson;
  metric: RegionalMetric;
  onMetricChange: (metric: RegionalMetric) => void;
}) {
  const { selectedRegion, setSelectedRegion } = useDashboardFilters();
  const [sortDescending, setSortDescending] = useState(true);
  const latestDate = data.at(-1)?.date ?? "";
  const rows = useMemo(() => {
    return geojson.features
      .map((feature) => {
        const region = feature.properties.psa_geolocation_name;
        return { region, value: valueFor(data, region, latestDate, metric) };
      })
      .sort((a, b) => {
        if (a.value === null) return 1;
        if (b.value === null) return -1;
        return sortDescending ? b.value - a.value : a.value - b.value;
      });
  }, [data, geojson, latestDate, metric, sortDescending]);

  const valueHeader = metric === "index" ? "Index" : metric === "yoy" ? "YoY" : "MoM";
  const note = useMemo(
    () => regionalNote(rows.map((row) => ({ name: row.region, value: row.value })), metric),
    [rows, metric],
  );

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <SegmentedControlMetric value={metric} onChange={onMetricChange} />
        <span className="caption">{rows.length} regions</span>
      </div>
      {note && <p className="caption mb-3">{note}</p>}
      {/* Edge fades hint that the list scrolls; sticky header stays put. */}
      <div className="relative">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-10 h-4 bg-gradient-to-b from-panel to-transparent" />
        <div className="table-scroll max-h-[340px] overflow-y-auto pr-1" role="region" aria-label="Regional CPI comparison" tabIndex={0}>
          <table className="w-full text-sm">
            <caption className="sr-only">Regional CPI values, sorted by the selected measure</caption>
            <thead>
              <tr className="caption text-left">
                <th scope="col" className="sticky top-0 bg-panel py-2 pr-2 font-normal">#</th>
                <th scope="col" className="sticky top-0 bg-panel py-2 pr-4 font-normal">Region</th>
                <th scope="col" aria-sort={sortDescending ? "descending" : "ascending"} className="sticky top-0 whitespace-nowrap bg-panel text-right font-normal">
                  <button type="button" className="inline-flex min-h-[44px] items-center gap-1 rounded-md px-1 hover:text-ink"
                    onClick={() => setSortDescending((current) => !current)}
                    aria-label={`Sort regions by ${valueHeader}, ${sortDescending ? "lowest first" : "highest first"}`}>
                    {valueHeader}{metric === "index" ? " (2018 = 100)" : " %"}<span aria-hidden>{sortDescending ? " ↓" : " ↑"}</span>
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const isChange = metric !== "index";
                const tone =
                  row.value === null
                    ? "text-muted"
                    : isChange && row.value > 0
                      ? "text-alert"
                      : isChange && row.value < 0
                        ? "text-green"
                        : "text-ink";
                return (
                  <tr key={row.region} className={`border-t border-ink/6 transition-colors hover:bg-ink/4 ${selectedRegion === row.region ? "bg-accent/10" : ""}`}>
                    <td className="tnum py-2.5 pr-2 text-xs text-muted">{index + 1}</td>
                    <td className="py-2.5 pr-4"><button type="button" aria-pressed={selectedRegion === row.region} onClick={() => setSelectedRegion(selectedRegion === row.region ? null : row.region)} className="min-h-11 text-left hover:text-accent">{row.region}{selectedRegion === row.region && <span className="block text-xs text-accent">Selected</span>}</button></td>
                    <td className={`tnum py-2.5 text-right ${tone}`}>
                      {row.value === null
                        ? "No data"
                        : `${row.value > 0 && isChange ? "+" : ""}${row.value.toFixed(1)}${metric === "index" ? "" : "%"}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-4 bg-gradient-to-t from-panel to-transparent" />
      </div>
    </>
  );
}
