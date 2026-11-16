"use client";

import { shiftMonths } from "@/lib/periods";
import { useMemo, useState } from "react";
import { geoMercator, geoPath } from "d3-geo";
import type { PhDetailRecord } from "@/lib/types";

type ZoneFeature = {
  type: "Feature";
  properties: { zone_id: string; psa_geolocation_name: string };
  geometry: GeoJSON.Geometry;
};

type ZoneGeoJson = {
  type: "FeatureCollection";
  features: ZoneFeature[];
};

export type MapMetric = "index" | "yoy" | "mom";

function getZoneValue(data: PhDetailRecord[], regionName: string, metric: MapMetric): number | null {
  const current = data.at(-1)?.[regionName];
  if (typeof current !== "number" || metric === "index") return typeof current === "number" ? current : null;
  const comparisonDate = getComparisonDate(data, metric);
  const comparison = data.find((row) => row.date === comparisonDate)?.[regionName];
  if (typeof comparison !== "number" || comparison === 0) return null;
  return ((current - comparison) / comparison) * 100;
}

function getComparisonDate(data: PhDetailRecord[], metric: MapMetric): string | null {
  if (metric === "index") return null;
  const latest = data.at(-1)?.date;
  return latest ? shiftMonths(latest, metric === "yoy" ? -12 : -1) : null;
}

export default function PhZoneMap({
  geojson,
  phDetail,
  selectedZone,
  onSelectZone,
  metric,
}: {
  geojson: ZoneGeoJson;
  phDetail: PhDetailRecord[];
  selectedZone: string | null;
  onSelectZone: (zoneId: string) => void;
  metric: MapMetric;
}) {
  const width = 400;
  const height = 520;
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);

  const paths = useMemo(() => {
    const projection = geoMercator().fitSize([width, height], geojson as unknown as GeoJSON.GeoJSON);
    const pathGenerator = geoPath(projection);
    return Object.fromEntries(geojson.features.map((feature) => [
      feature.properties.zone_id,
      pathGenerator(feature as unknown as GeoJSON.Feature) ?? "",
    ]));
  }, [geojson]);
  const zoneValues = useMemo(() => Object.fromEntries(geojson.features.map((feature) => [
    feature.properties.zone_id,
    getZoneValue(phDetail, feature.properties.psa_geolocation_name, metric),
  ])), [geojson, phDetail, metric]);

  // Fill intensity reflects the actual CPI value, not a decorative
  // palette - the map itself is a data encoding, per the design
  // principle we set: "data is the hero, not decoration."
  const numericValues = Object.values(zoneValues).filter((v): v is number => v !== null);
  const minVal = numericValues.length ? Math.min(...numericValues) : 0;
  const maxVal = numericValues.length ? Math.max(...numericValues) : 0;

  function fillFor(zoneId: string): string {
    const v = zoneValues[zoneId];
    if (v === null) return "var(--color-map-null)";
    if (minVal === maxVal) return "var(--color-map-high)";
    const t = (v - minVal) / (maxVal - minVal); // 0..1
    // Interpolate between the low/high ramp tokens so a higher CPI reads
    // as visually "heavier". Using color-mix keeps the actual colors in
    // globals.css, where dark mode can retune them without touching JS.
    return `color-mix(in hsl, var(--color-map-low), var(--color-map-high) ${(t * 100).toFixed(1)}%)`;
  }

  const hoveredFeature = geojson.features.find((feature) => feature.properties.zone_id === hoveredZone);
  const latestDate = phDetail.at(-1)?.date ?? "Unavailable";
  const metricLabel = metric === "index" ? "Regional CPI index" : metric === "yoy" ? "Year-over-year change" : "Month-over-month change";
  const unit = metric === "index" ? "2018 = 100" : "%";
  const comparisonDate = getComparisonDate(phDetail, metric);

  return (
    <div className="relative mx-auto w-full max-w-md">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto"
        role="img"
        aria-label={`${metricLabel} map of the Philippines' 18 regions`}
      >
      {geojson.features.map((feature) => {
        const zoneId = feature.properties.zone_id;
        const isSelected = selectedZone === zoneId;
        return (
          <path
            key={zoneId}
            d={paths[zoneId]}
            fill={fillFor(zoneId)}
            stroke="var(--color-surface)"
            strokeWidth={isSelected ? 2 : 1}
            className="cursor-pointer transition-all duration-150 ease-out hover:opacity-90"
            style={{
              filter: isSelected ? "drop-shadow(0 4px 8px rgba(0,0,0,0.25))" : "none",
              transformOrigin: "center",
              transform: isSelected ? "scale(1.02)" : "scale(1)",
            }}
            onClick={() => onSelectZone(zoneId)}
            onMouseEnter={() => setHoveredZone(zoneId)}
            onMouseLeave={() => setHoveredZone(null)}
            tabIndex={0}
            role="button"
            aria-pressed={isSelected}
            aria-label={`${feature.properties.psa_geolocation_name}, ${metricLabel} ${zoneValues[zoneId]?.toFixed(1) ?? "unavailable"}, ${unit}, ${latestDate}`}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelectZone(zoneId);
              }
            }}
          />
        );
      })}
      </svg>
      {hoveredFeature && (
        <div
          className="pointer-events-none absolute left-2 top-2 max-w-[15rem] rounded-xl px-3 py-2 text-xs backdrop-blur-md"
          style={{
            background: "color-mix(in srgb, var(--surface-2) 88%, transparent)",
            border: "1px solid var(--border)",
            boxShadow: "0 4px 16px rgba(0,0,0,0.12)",
          }}
        >
          <p className="font-medium text-ink">{hoveredFeature.properties.psa_geolocation_name}</p>
          <p className="tnum mt-1 text-muted">{metricLabel}: {zoneValues[hoveredZone ?? ""] === null ? "No data available" : `${zoneValues[hoveredZone ?? ""]?.toFixed(1)}${metric === "index" ? "" : "%"}`}</p>
          {comparisonDate && <p className="tnum text-muted">vs {comparisonDate}</p>}
          <p className="tnum text-muted">Latest available: {latestDate}</p>
        </div>
      )}
      <div className="mt-2 text-xs text-muted">
        <p className="tnum">{metricLabel} &middot; {unit}</p>
        <div className="mt-1 flex items-center gap-2"><span>Lower</span><span className="h-1.5 flex-1 rounded-full" style={{ background: "linear-gradient(to right, var(--color-map-low), var(--color-map-high))" }} /><span>Higher</span></div>
      </div>
    </div>
  );
}