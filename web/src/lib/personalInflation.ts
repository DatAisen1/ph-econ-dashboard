// Pure functions for the personal inflation calculator - no React/DOM
// dependency, same convention as format.ts and cpiMetrics.ts.
//
// Method: a personal basket is expressed as monthly peso amounts per
// COICOP division. Shares are derived by normalizing those amounts, and
// a personal index is built by weighting each month's division indices:
//
//   personal_index_t = SUM(share_i * index_i,t) / SUM(share_i over non-null i)
//
// The denominator re-normalizes over divisions that actually have a
// published index that month - a missing division doesn't blank the
// whole month, it just stops contributing. YoY inflation is the usual
// index_t / index_{t-12} - 1. This is a Laspeyres-style elementary
// aggregate - an estimate, not the official chained-basket number.

import { indexByDate, shiftMonths } from "./periods";
import type { PhCommodityRecord, PhWeightsRecord } from "@/lib/types";
import { computeChange, type ChangeResult } from "@/lib/format";
import { DIVISION_KEYS, type DivisionKey } from "@/lib/commodities";

export const ALL_ITEMS_KEY = "0 - ALL ITEMS";

export type BasketAmounts = Record<DivisionKey, number>;

export type PersonalIndexPoint = {
  date: string;
  personal: number | null;
  official: number | null;
};

export function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

export function weightsRecordFor(
  weights: PhWeightsRecord[],
  geolocation: string,
): PhWeightsRecord | undefined {
  return weights.find((row) => row.geolocation_name === geolocation);
}

// Prefill the basket from official division shares scaled to a monthly
// budget. Missing division shares count as zero.
export function amountsFromWeights(
  weightsRow: PhWeightsRecord | undefined,
  monthlyBudget: number,
): BasketAmounts {
  const amounts = {} as BasketAmounts;
  for (const key of DIVISION_KEYS) {
    const share = weightsRow ? numeric(weightsRow[key]) : null;
    amounts[key] = share !== null && monthlyBudget > 0 ? (share / 100) * monthlyBudget : 0;
  }
  return amounts;
}

export function totalAmount(amounts: BasketAmounts): number {
  return DIVISION_KEYS.reduce((sum, key) => sum + Math.max(0, amounts[key] || 0), 0);
}

// Monthly peso amounts -> percentage shares. Returns null when the
// basket is empty (all zeros / negatives) so the UI can say so instead
// of dividing by zero.
export function sharesFromAmounts(amounts: BasketAmounts): Record<DivisionKey, number> | null {
  const total = totalAmount(amounts);
  if (total <= 0) return null;
  const shares = {} as Record<DivisionKey, number>;
  for (const key of DIVISION_KEYS) {
    shares[key] = (Math.max(0, amounts[key] || 0) / total) * 100;
  }
  return shares;
}

// One row per (date, geolocation) is expected; callers pre-filter the
// geolocation. Rows are used in file order, which build_ph_commodity_json
// already guarantees is chronological.
export function buildPersonalIndexSeries(
  rows: PhCommodityRecord[],
  shares: Record<DivisionKey, number>,
): PersonalIndexPoint[] {
  return rows.map((row) => {
    let weighted = 0;
    let shareUsed = 0;
    for (const key of DIVISION_KEYS) {
      const share = shares[key];
      const index = numeric(row[key]);
      if (share > 0 && index !== null) {
        weighted += share * index;
        shareUsed += share;
      }
    }
    return {
      date: row.date,
      personal: shareUsed > 0 ? weighted / shareUsed : null,
      official: numeric(row[ALL_ITEMS_KEY]),
    };
  });
}

// Latest YoY for one series key ("personal" or "official"): the last
// non-null point against the same calendar month one year earlier.
export function latestYoy(
  series: PersonalIndexPoint[],
  key: "personal" | "official",
): { change: ChangeResult; currentDate: string; previousDate: string } | null {
  const byDate = indexByDate(series);
  for (let i = series.length - 1; i >= 0; i -= 1) {
    if (series[i][key] !== null) {
      const previous = byDate.get(shiftMonths(series[i].date, -12));
      const change = computeChange(series[i][key], previous ? previous[key] : null);
      if (change) {
        return { change, currentDate: series[i].date, previousDate: shiftMonths(series[i].date, -12) };
      }
      return null;
    }
  }
  return null;
}

// Per-division YoY for the results table, at the latest month where the
// official all-items index exists. Null for a division that lacks a
// value in either month.
export function divisionYoys(
  rows: PhCommodityRecord[],
): { date: string; previousDate: string; yoy: Record<DivisionKey, number | null> } | null {
  const latestIndex = rows.findLastIndex((row) => numeric(row[ALL_ITEMS_KEY]) !== null);
  if (latestIndex < 0) return null;
  const latest = rows[latestIndex];
  const previous = indexByDate(rows).get(shiftMonths(latest.date, -12));
  const yoy = {} as Record<DivisionKey, number | null>;
  for (const key of DIVISION_KEYS) {
    const change = computeChange(numeric(latest[key]), previous ? numeric(previous[key]) : null);
    yoy[key] = change ? change.percent : null;
  }
  return { date: latest.date, previousDate: previous?.date ?? "", yoy };
}
