"use client";

import SegmentedControl from "@/components/ui/SegmentedControl";
import type { MapMetric } from "@/features/cpi/PhZoneMap";

// The Index | YoY | MoM metric switcher used by the map, regional
// table, and breakdown chart - one component so all three stay
// identical.
export default function SegmentedControlMetric({
  value,
  onChange,
}: {
  value: MapMetric;
  onChange: (metric: MapMetric) => void;
}) {
  return (
    <SegmentedControl<MapMetric>
      ariaLabel="Metric"
      options={[
        { value: "index", label: "Index" },
        { value: "yoy", label: "YoY" },
        { value: "mom", label: "MoM" },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}
