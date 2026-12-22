import { geoMercator, geoPath } from "d3-geo";
import type { RegionGeoJson } from "@/lib/types";

export function projectRegions(
  geojson: RegionGeoJson,
  width: number,
  height: number,
  inset: number,
) {
  const projection = geoMercator().fitExtent(
    [[inset, inset], [width - inset, height - inset]],
    geojson as unknown as GeoJSON.GeoJSON,
  );
  const path = geoPath(projection).digits(1);
  return geojson.features.map(feature => ({
    ...feature.properties,
    path: path(feature as unknown as GeoJSON.Feature) ?? "",
  }));
}
