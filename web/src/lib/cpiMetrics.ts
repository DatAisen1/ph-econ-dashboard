import { indexByDate, shiftMonths } from "./periods";
import { computeChange, type ChangeResult } from "@/lib/format";
import type { PhCommodityRecord, PhDetailRecord } from "@/lib/types";

export const FOOD_COMMODITY_KEY = "01 - FOOD AND NON-ALCOHOLIC BEVERAGES";

export type CpiOverviewMetrics = {
  latestDate: string | null;
  nationalCpi: number | null;
  yoy: ChangeResult | null;
  yoyDate: string | null;
  mom: ChangeResult | null;
  momDate: string | null;
  foodCpi: number | null;
  nationalPrevious: number | null;
  nationalPreviousDate: string | null;
  yoyPrevious: ChangeResult | null;
  momPrevious: ChangeResult | null;
  foodPrevious: number | null;
};

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

function latestIndex(data: PhDetailRecord[], key: string): number {
  for (let index = data.length - 1; index >= 0; index -= 1) {
    if (numeric(data[index][key]) !== null) return index;
  }
  return -1;
}

function periodIndex(data: PhDetailRecord[], key: string, selectedDate?: string): number {
  if (selectedDate) {
    const index = data.findIndex((row) => row.date === selectedDate && numeric(row[key]) !== null);
    return index;
  }
  return latestIndex(data, key);
}

export function getCpiOverviewMetrics(
  phDetail: PhDetailRecord[],
  phCommodity: PhCommodityRecord[],
  selectedDate?: string,
): CpiOverviewMetrics {
  const index = periodIndex(phDetail, "PHILIPPINES", selectedDate);
  if (index < 0) {
    return { latestDate: null, nationalCpi: null, yoy: null, yoyDate: null, mom: null, momDate: null, foodCpi: null, nationalPrevious: null, nationalPreviousDate: null, yoyPrevious: null, momPrevious: null, foodPrevious: null };
  }

  const latest = phDetail[index];
  const nationalCpi = numeric(latest.PHILIPPINES);
  const byDate = indexByDate(phDetail);
  const previousMonth = byDate.get(shiftMonths(latest.date, -1));
  const twoMonthsAgo = byDate.get(shiftMonths(latest.date, -2));
  const previousYear = byDate.get(shiftMonths(latest.date, -12));
  const previousMonthYearAgo = byDate.get(shiftMonths(latest.date, -13));
  const foodRow = phCommodity.find(
    (row) => row.date === latest.date && row.geolocation_name === "PHILIPPINES",
  );
  const previousFoodRow = previousMonth
    ? phCommodity.find((row) => row.date === previousMonth.date && row.geolocation_name === "PHILIPPINES")
    : undefined;

  return {
    latestDate: latest.date,
    nationalCpi,
    yoy: computeChange(nationalCpi, numeric(previousYear?.PHILIPPINES)),
    yoyDate: previousYear?.date ?? null,
    mom: computeChange(nationalCpi, numeric(previousMonth?.PHILIPPINES)),
    momDate: previousMonth?.date ?? null,
    foodCpi: numeric(foodRow?.[FOOD_COMMODITY_KEY]),
    nationalPrevious: numeric(previousMonth?.PHILIPPINES),
    nationalPreviousDate: previousMonth?.date ?? null,
    yoyPrevious: computeChange(numeric(previousMonth?.PHILIPPINES), numeric(previousMonthYearAgo?.PHILIPPINES)),
    momPrevious: computeChange(numeric(previousMonth?.PHILIPPINES), numeric(twoMonthsAgo?.PHILIPPINES)),
    foodPrevious: numeric(previousFoodRow?.[FOOD_COMMODITY_KEY]),
  };
}

export type RegionYoySnapshot = {
  yoy: number | null;
  latestDate: string | null;
  comparisonDate: string | null;
};

// Latest year-over-year CPI change per region column, for the landing
// hero map. Each region uses its own latest non-null observation so a
// lagging region doesn't inherit another region's period.
export function getRegionYoySnapshot(
  phDetail: PhDetailRecord[],
  regionNames: string[],
): Record<string, RegionYoySnapshot> {
  const byDate = indexByDate(phDetail);
  const result: Record<string, RegionYoySnapshot> = {};
  for (const name of regionNames) {
    const index = latestIndex(phDetail, name);
    if (index < 0) {
      result[name] = { yoy: null, latestDate: null, comparisonDate: null };
      continue;
    }
    const latest = phDetail[index];
    const comparisonDate = shiftMonths(latest.date, -12);
    const current = numeric(latest[name]);
    const previous = numeric(byDate.get(comparisonDate)?.[name]);
    result[name] = {
      yoy: current !== null && previous !== null && previous !== 0
        ? ((current - previous) / previous) * 100
        : null,
      latestDate: latest.date,
      comparisonDate,
    };
  }
  return result;
}

// Raw last-N series behind each KPI card, for the Datatype sparkline
// glyphs. phDetail rows are assumed ascending by date (export order),
// Calendar lookups preserve missing months.
export type KpiSparkSeries = {
  index: number[];
  yoy: number[];
  mom: number[];
  food: number[];
};

export function kpiSparkSeries(
  phDetail: PhDetailRecord[],
  phCommodity: PhCommodityRecord[],
  points = 12,
): KpiSparkSeries {
  const index: number[] = [];
  const yoy: number[] = [];
  const mom: number[] = [];
  const food: number[] = [];

  const byDate = indexByDate(phDetail);
  for (let i = Math.max(0, phDetail.length - points); i < phDetail.length; i += 1) {
    const current = numeric(phDetail[i].PHILIPPINES);
    if (current !== null) index.push(current);

    const yearAgo = numeric(byDate.get(shiftMonths(phDetail[i].date, -12))?.PHILIPPINES);
    if (current !== null && yearAgo !== null && yearAgo !== 0) {
      yoy.push(((current - yearAgo) / yearAgo) * 100);
    }

    const monthAgo = numeric(byDate.get(shiftMonths(phDetail[i].date, -1))?.PHILIPPINES);
    if (current !== null && monthAgo !== null && monthAgo !== 0) {
      mom.push(((current - monthAgo) / monthAgo) * 100);
    }
  }

  // Commodity rows are per-geography; take the PHILIPPINES block's last
  // `points` rows in date order.
  const nationalRows = phCommodity
    .filter((row) => row.geolocation_name === "PHILIPPINES")
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-points);
  for (const row of nationalRows) {
    const value = numeric(row[FOOD_COMMODITY_KEY]);
    if (value !== null) food.push(value);
  }

  return { index, yoy, mom, food };
}
