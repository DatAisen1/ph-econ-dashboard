"use client";

import { shiftMonths } from "@/lib/periods";
import { useId, useMemo, useState } from "react";
import { projectRegions } from "@/lib/regionProjection";
import type { PhDetailRecord, RegionGeoJson } from "@/lib/types";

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
  const mapId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [hoveredZone, setHoveredZone] = useState<string | null>(null);

  const paths = useMemo(() => {
    return Object.fromEntries(projectRegions(geojson as RegionGeoJson, width, height, 12)
      .map(feature => [feature.zone_id, feature.path]));
  }, [geojson]);
  const zoneValues = useMemo(() => Object.fromEntries(geojson.features.map((feature) => [
    feature.properties.zone_id,
    getZoneValue(phDetail, feature.properties.psa_geolocation_name, metric),
  ])), [geojson, phDetail, metric]);

  const numericValues = Object.values(zoneValues).filter((v): v is number => v !== null);
  const minVal = numericValues.length ? Math.min(...numericValues) : 0;
  const maxVal = numericValues.length ? Math.max(...numericValues) : 0;

  function fillFor(zoneId: string): string {
    const value = zoneValues[zoneId];
    if (value === null) return "#46545d";
    const t = minVal === maxVal ? 1 : (value - minVal) / (maxVal - minVal);
    const low = [53, 91, 119];
    const high = [165, 226, 255];
    return "rgb(" + low.map((channel, i) => Math.round(channel + (high[i] - channel) * t)).join(",") + ")";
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
        className="regional-dot-map w-full h-auto"
        role="img"
        aria-label={`${metricLabel} map of the Philippines' 18 regions`}
      >
      <defs>
        {geojson.features.map((feature, index) => (
          <pattern key={feature.properties.zone_id} id={mapId + "-dots-" + index} width="5.5" height="5.5" patternUnits="userSpaceOnUse">
            <circle cx="2.75" cy="2.75" r="2.05" fill={fillFor(feature.properties.zone_id)} />
          </pattern>
        ))}
      </defs>
      {geojson.features.map((feature, index) => {
        const zoneId = feature.properties.zone_id;
        const isSelected = selectedZone === zoneId;
        return (
          <path
            key={zoneId}
            d={paths[zoneId]}
            fill={"url(#" + mapId + "-dots-" + index + ")"}
            stroke={isSelected || hoveredZone === zoneId ? "#b9e6ff" : "transparent"}
            strokeWidth={isSelected ? 1.5 : .8}
            className="regional-dot-region cursor-pointer"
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
        <div className="mt-1 flex items-center gap-2"><span>Lower</span><span className="h-1.5 flex-1 rounded-full" style={{ background: "linear-gradient(to right, #355b77, #a5e2ff)" }} /><span>Higher</span></div>
      </div>
    </div>
  );
}
