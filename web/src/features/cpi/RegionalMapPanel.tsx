"use client";

import PhZoneMap, { type MapMetric } from "@/features/cpi/PhZoneMap";
import Panel from "@/components/ui/Panel";
import SegmentedControlMetric from "@/components/ui/SegmentedControlMetric";
import { useDashboardFilters } from "@/features/cpi/DashboardFilters";
import type { PhDetailRecord, RegionGeoJson } from "@/lib/types";

// Map card: PhZoneMap + the accessible region select + the metric
// segmented control, all inside one Panel. The select exists because
// small regions (NCR especially) are impractical to tap on touch
// screens.
export default function RegionalMapPanel({
  phDetail,
  geojson,
  metric,
}: {
  phDetail: PhDetailRecord[];
  geojson: RegionGeoJson;
  metric: MapMetric;
}) {
  const { selectedRegion, setSelectedRegion, setMetric } = useDashboardFilters();
  const selectedZone =
    geojson.features.find(
      (feature) => feature.properties.psa_geolocation_name === selectedRegion,
    )?.properties.zone_id ?? null;

  return (
    <Panel
      title="Regions"
      subtitle="Tap a region, or pick one below"
      actions={<SegmentedControlMetric value={metric} onChange={setMetric} />}
    >
      <PhZoneMap
        geojson={geojson}
        phDetail={phDetail}
        selectedZone={selectedZone}
        metric={metric}
        onSelectZone={(zoneId) => {
          const region =
            geojson.features.find((feature) => feature.properties.zone_id === zoneId)?.properties
              .psa_geolocation_name ?? null;
          setSelectedRegion(selectedRegion === region ? null : region);
        }}
      />
      <label className="mt-3 flex flex-col gap-1.5">
        <span className="caption">Compare region</span>
        <select
          value={selectedRegion ?? ""}
          onChange={(event) => setSelectedRegion(event.target.value === "" ? null : event.target.value)}
          className="select w-full"
          aria-label="Select a region to compare"
        >
          <option value="">Philippines (national)</option>
          {geojson.features
            .map((feature) => feature.properties.psa_geolocation_name)
            .map((region) => (
              <option key={region} value={region}>
                {region}
              </option>
            ))}
        </select>
      </label>
    </Panel>
  );
}
