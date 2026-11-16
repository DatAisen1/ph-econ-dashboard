import type { PhCommodityRecord } from "./types";

// Keep readable generated JSON on disk, but send each long division name only
// once across the server/client boundary. Missing values remain unavailable.
export type CommodityPayload = {
  columns: string[];
  rows: [date: string, geography: string, ...values: (string | number | null)[]][];
};

export function packCommodityData(records: PhCommodityRecord[]): CommodityPayload {
  const columns = [...new Set(records.flatMap(Object.keys))]
    .filter((key) => key !== "date" && key !== "geolocation_name");
  return {
    columns,
    rows: records.map((row) => [row.date, row.geolocation_name, ...columns.map((key) => row[key] ?? null)]),
  };
}

export function unpackCommodityData(payload: CommodityPayload): PhCommodityRecord[] {
  return payload.rows.map(([date, geolocation_name, ...values]) => {
    const row: PhCommodityRecord = { date, geolocation_name };
    payload.columns.forEach((key, index) => { row[key] = values[index] ?? null; });
    return row;
  });
}
