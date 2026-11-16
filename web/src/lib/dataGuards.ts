import type {
  CountryComparisonData,
  PhCommodityRecord,
  PhDetailRecord,
  PhWeightsRecord,
} from "./types";
import { DIVISION_KEYS } from "./commodities";

// Build-time data guards. These are called at module scope next to the
// static JSON imports, so they run during `next build` static
// generation (and again in the client bundle). If a daily automated
// refresh ever commits corrupt or empty JSON, the build throws and the
// last good deployment stays live instead of shipping a blank dashboard.
//
// Keep the checks cheap and structural: file non-empty, required keys
// present, not all-null. Deep statistical validation belongs in the
// pipeline (dbt tests), not the frontend.

function fail(file: string, reason: string): never {
  throw new Error(`Data guard failed for ${file}: ${reason}`);
}

function isObjectRow(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function assertPhDetailData(rows: unknown): asserts rows is PhDetailRecord[] {
  const file = "ph_detail.json";
  if (!Array.isArray(rows) || rows.length === 0) {
    fail(file, "expected a non-empty array of monthly records");
  }
  if (!rows.every(isObjectRow) || !rows.every((row) => typeof row.date === "string")) {
    fail(file, "every row must be an object with a string `date` (YYYY-MM)");
  }
  const hasPhilippines = rows.some(
    (row) => typeof row.PHILIPPINES === "number" && Number.isFinite(row.PHILIPPINES),
  );
  if (!hasPhilippines) {
    fail(file, "no numeric PHILIPPINES value found - national series would be empty");
  }
}

export function assertPhCommodityData(rows: unknown): asserts rows is PhCommodityRecord[] {
  const file = "ph_commodity.json";
  if (!Array.isArray(rows) || rows.length === 0) {
    fail(file, "expected a non-empty array of monthly records");
  }
  if (
    !rows.every(isObjectRow) ||
    !rows.every((row) => typeof row.date === "string" && typeof row.geolocation_name === "string")
  ) {
    fail(file, "every row must be an object with `date` and `geolocation_name`");
  }
  // A refresh could plausibly drop one division column, but losing ALL of
  // them means the export is broken.
  const keysPresent = new Set(rows.flatMap((row) => Object.keys(row)));
  const missing = DIVISION_KEYS.filter((key) => !keysPresent.has(key));
  if (missing.length === DIVISION_KEYS.length) {
    fail(file, `none of the expected division keys are present (e.g. ${DIVISION_KEYS[0]})`);
  }
  const hasAnyValue = rows.some((row) =>
    DIVISION_KEYS.some((key) => typeof row[key] === "number" && Number.isFinite(row[key])),
  );
  if (!hasAnyValue) {
    fail(file, "every division value is null - the dashboard would render empty");
  }
}

export function assertCountryComparisonData(data: unknown): asserts data is CountryComparisonData {
  const file = "country_comparison.json";
  if (!isObjectRow(data) || Object.keys(data).length === 0) {
    fail(file, "expected a non-empty object keyed by indicator code");
  }
  for (const [code, indicator] of Object.entries(data)) {
    if (!isObjectRow(indicator) || !Array.isArray(indicator.series) || indicator.series.length === 0) {
      fail(file, `indicator ${code} has no series rows`);
    }
    if (!indicator.series.every((row) => isObjectRow(row) && typeof row.year === "number")) {
      fail(file, `indicator ${code} has series rows missing a numeric year`);
    }
  }
}

export function assertPhWeightsData(rows: unknown): asserts rows is PhWeightsRecord[] {
  const file = "ph_weights.json";
  if (!Array.isArray(rows) || rows.length === 0) {
    fail(file, "expected a non-empty array of weight records");
  }
  if (!rows.every(isObjectRow) || !rows.every((row) => typeof row.geolocation_name === "string")) {
    fail(file, "every row must be an object with `geolocation_name`");
  }
  const keysPresent = new Set(rows.flatMap((row) => Object.keys(row)));
  const missing = DIVISION_KEYS.filter((key) => !keysPresent.has(key));
  if (missing.length === DIVISION_KEYS.length) {
    fail(file, `none of the expected division keys are present (e.g. ${DIVISION_KEYS[0]})`);
  }
}
