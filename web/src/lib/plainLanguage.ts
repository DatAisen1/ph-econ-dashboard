// Plain-language layer: turns the exported CPI numbers into short,
// deterministic sentences a non-economist can act on. Pure functions,
// no React - same convention as format.ts and personalInflation.ts.
//
// Two guardrails keep the wording honest:
//   - Observational only. We say what the data shows ("rising fastest",
//     "biggest contributor"), never why ("because of fuel prices").
//   - Every sentence carries the number it translates, so plain
//     language never replaces or hides the figure.

import { formatDateLabel } from "./format";
import { shiftMonths } from "./periods";
import { COMMODITY_LABELS, DIVISION_KEYS, type DivisionKey } from "./commodities";
import type { CpiOverviewMetrics } from "./cpiMetrics";
import type {
  CountryComparisonRow,
  PhCommodityRecord,
  PhWeightsRecord,
} from "./types";

function numeric(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}

export function formatPeso(value: number): string {
  return `\u20B1${Intl.NumberFormat("en-PH", { maximumFractionDigits: 0 }).format(value)}`;
}

export function ordinal(n: number): string {
  const suffix = n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th";
  return `${n}${suffix}`;
}

function signedPercent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}%`;
}

function listJoin(parts: string[]): string {
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

// ------------------------------------------------------------------
// Purchasing-power translations ("what does an index of 136.4 mean?")
// ------------------------------------------------------------------

// The index IS a peso ratio: 136.4 against a 2018 base of 100 means
// what cost ₱100 in 2018 costs ₱136.40 now.
export function pesoVs2018(index: number, baseAmount = 100): number {
  return (baseAmount * index) / 100;
}

// What `amount` pesos at `indexThen` costs at `indexNow`.
export function pesoEquivalent(
  amount: number,
  indexNow: number,
  indexThen: number,
): number | null {
  if (indexThen === 0) return null;
  return (amount * indexNow) / indexThen;
}

// ------------------------------------------------------------------
// Category drivers: which divisions contribute most to headline YoY.
// contribution_i = division_share_i * yoy_i / 100 (percentage points of
// the headline rate). Exported weights are already normalized so each
// geography's shares sum to ~100, so contributions sum to ~the
// headline YoY - a defensible approximation, phrased as "biggest
// contributors" rather than a causal claim.
// ------------------------------------------------------------------

export type DivisionDriver = {
  key: DivisionKey;
  label: string;
  yoy: number;
  contribution: number;
};

export function divisionDrivers(
  phCommodity: PhCommodityRecord[],
  weights: PhWeightsRecord[],
  date: string,
  geo = "PHILIPPINES",
): DivisionDriver[] {
  const row = phCommodity.find((r) => r.date === date && r.geolocation_name === geo);
  const previous = phCommodity.find(
    (r) => r.date === shiftMonths(date, -12) && r.geolocation_name === geo,
  );
  const weightsRow = weights.find((w) => w.geolocation_name === geo);
  if (!row || !previous || !weightsRow) return [];

  return DIVISION_KEYS.map((key) => {
    const current = numeric(row[key]);
    const base = numeric(previous[key]);
    const share = numeric(weightsRow[key]);
    if (current === null || base === null || base === 0 || share === null) return null;
    const yoy = ((current - base) / base) * 100;
    return {
      key,
      label: (COMMODITY_LABELS[key] ?? key).toLowerCase(),
      yoy,
      contribution: (share * yoy) / 100,
    };
  })
    .filter((d): d is DivisionDriver => d !== null)
    .sort((a, b) => b.contribution - a.contribution);
}

// ------------------------------------------------------------------
// Dashboard headline
// ------------------------------------------------------------------

// Words for the direction of travel; |delta| < 0.1pp reads as
// "holding steady" to a non-economist, anything larger gets a verb.
const STEADY_EPSILON = 0.1;

export type DashboardHeadline = {
  lead: string;
  detail: string | null;
};

export function dashboardHeadline(
  metrics: CpiOverviewMetrics,
  drivers: DivisionDriver[],
): DashboardHeadline | null {
  const { nationalCpi, yoy, yoyDate, yoyPrevious, mom, momDate } = metrics;

  let lead: string;
  if (nationalCpi !== null && yoy !== null && yoyDate) {
    const then = pesoEquivalent(1000, nationalCpi, nationalCpi / (1 + yoy.percent / 100));
    const direction = yoy.percent >= 0 ? "higher" : "lower";
    lead =
      then === null
        ? `Prices are ${Math.abs(yoy.percent).toFixed(1)}% ${direction} than a year ago.`
        : `Prices are ${Math.abs(yoy.percent).toFixed(1)}% ${direction} than a year ago \u2014 ${formatPeso(1000)} of goods in ${formatDateLabel(yoyDate)} now costs about ${formatPeso(then)}.`;
  } else if (nationalCpi !== null) {
    // Rare fallback: early periods without a year-ago comparison.
    lead = `Prices are ${(nationalCpi - 100).toFixed(1)}% above their 2018 level \u2014 ${formatPeso(100)} in 2018 buys what ${formatPeso(pesoVs2018(nationalCpi))} buys now.`;
  } else {
    return null;
  }

  const sentences: string[] = [];
  if (yoy !== null && yoyPrevious !== null) {
    const delta = yoy.percent - yoyPrevious.percent;
    if (delta > STEADY_EPSILON) {
      sentences.push(`That rate is speeding up \u2014 it was ${yoyPrevious.percent.toFixed(1)}% a month ago.`);
    } else if (delta < -STEADY_EPSILON) {
      sentences.push(`That rate is easing \u2014 it was ${yoyPrevious.percent.toFixed(1)}% a month ago.`);
    } else {
      sentences.push("That is roughly the same pace as a month ago.");
    }
  } else if (mom !== null && momDate) {
    sentences.push(
      `Prices moved ${signedPercent(mom.percent)} in ${formatDateLabel(momDate)} alone.`,
    );
  }

  const positive = drivers.filter((d) => d.contribution > 0);
  if (positive.length > 0) {
    const names = listJoin(positive.slice(0, 2).map((d) => d.label));
    sentences.push(
      positive.length === 1
        ? `The biggest contributor is ${names}.`
        : `The biggest contributors are ${names}.`,
    );
  } else if (drivers.length > 0) {
    sentences.push("No category is pushing prices up on its own.");
  }

  return { lead, detail: sentences.length > 0 ? sentences.join(" ") : null };
}

// ------------------------------------------------------------------
// Per-card plain captions (folded into the KPI sub-line so each card
// keeps one focal point)
// ------------------------------------------------------------------

export function indexPesoCaption(index: number, dateLabel: string): string {
  return `${formatPeso(100)} in 2018 = ${formatPeso(pesoVs2018(index))} in ${dateLabel}`;
}

export function yoyCaption(percent: number, comparisonDate: string): string {
  return percent >= 0
    ? `Prices ${percent.toFixed(1)}% higher than in ${formatDateLabel(comparisonDate)}`
    : `Prices ${Math.abs(percent).toFixed(1)}% lower than in ${formatDateLabel(comparisonDate)}`;
}

export function momCaption(percent: number, comparisonDate: string): string {
  return percent >= 0
    ? `Prices ${percent.toFixed(1)}% higher than in ${formatDateLabel(comparisonDate)}`
    : `Prices ${Math.abs(percent).toFixed(1)}% lower than in ${formatDateLabel(comparisonDate)}`;
}

export function indexAboveBaseCaption(index: number, dateLabel: string, subject = "Prices"): string {
  const above = index - 100;
  return above >= 0
    ? `${subject} ${above.toFixed(1)}% above 2018 levels \u00b7 ${dateLabel}`
    : `${subject} ${Math.abs(above).toFixed(1)}% below 2018 levels \u00b7 ${dateLabel}`;
}

// ------------------------------------------------------------------
// "What to notice" notes for the category and regional sections
// ------------------------------------------------------------------

type NamedValue = { name: string; value: number | null };
type ResolvedValue = { name: string; value: number };

// Shared shape: top + bottom of a sorted list, phrased per metric.
// Returns null when fewer than two regions/categories have data -
// a "highest" claim about a single row would be vacuous.
function extremesNote(
  items: NamedValue[],
  phrasing: (top: ResolvedValue, bottom: ResolvedValue) => string,
): string | null {
  const valid = items
    .filter((item): item is ResolvedValue => item.value !== null)
    .sort((a, b) => b.value - a.value);
  if (valid.length < 2) return null;
  return phrasing(valid[0], valid[valid.length - 1]);
}

export function categoryNote(
  items: NamedValue[],
  metric: "index" | "yoy" | "mom",
): string | null {
  if (metric === "index") {
    return extremesNote(
      items,
      (top, bottom) =>
        `Furthest above 2018 prices: ${top.name} (${top.value.toFixed(1)}). Closest: ${bottom.name} (${bottom.value.toFixed(1)}).`,
    );
  }
  const span = metric === "yoy" ? "over the past year" : "in the last month";
  return extremesNote(
    items,
    (top, bottom) =>
      `Rising fastest ${span}: ${top.name} (${signedPercent(top.value)}). Slowest: ${bottom.name} (${signedPercent(bottom.value)}).`,
  );
}

export function regionalNote(
  rows: NamedValue[],
  metric: "index" | "yoy" | "mom",
): string | null {
  // Region names already carry parentheses ("Region V (Bicol Region)"),
  // so the value follows a dash rather than a second pair of parens.
  if (metric === "index") {
    return extremesNote(
      rows,
      (top, bottom) =>
        `Highest price level vs 2018: ${top.name} \u2014 ${top.value.toFixed(1)}. Lowest: ${bottom.name} \u2014 ${bottom.value.toFixed(1)}.`,
    );
  }
  const span = metric === "yoy" ? "over the past year" : "in the last month";
  return extremesNote(
    rows,
    (top, bottom) =>
      `Prices rising fastest ${span}: ${top.name} \u2014 ${signedPercent(top.value)}. Slowest: ${bottom.name} \u2014 ${signedPercent(bottom.value)}.`,
  );
}

// ------------------------------------------------------------------
// Country comparison rank: "2nd-lowest inflation among these five"
// ------------------------------------------------------------------

// Ordering is indicator-specific: for inflation and unemployment a
// lower rank position is "lower"; for GDP measures higher is "larger".
// Unknown indicators get a neutral "ranks N of M" phrasing.
const PEER_RANK_STYLE: Record<string, { ascending: boolean; descriptor: string }> = {
  "FP.CPI.TOTL.ZG": { ascending: true, descriptor: "lowest inflation" },
  "SL.UEM.TOTL.ZS": { ascending: true, descriptor: "lowest unemployment" },
  "NY.GDP.MKTP.CD": { ascending: false, descriptor: "largest economy" },
  "NY.GDP.MKTP.KD.ZG": { ascending: false, descriptor: "fastest growth" },
  "NY.GDP.PCAP.KD": { ascending: false, descriptor: "highest output per person" },
};

export type PeerRank = {
  rank: number;
  total: number;
  descriptor: string | null;
};

// ------------------------------------------------------------------
// Datatype expressions: the {l:...} glyph takes 0-100 values (up to 20
// points), so series are min-max normalized - the sparkline carries
// shape ("is it rising?"), the actual number sits next to it.
// ------------------------------------------------------------------

export function toDatatypeExpr(values: number[]): string | null {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  // A flat series renders at mid-height - more honest than 0 or 100.
  const normalized =
    max - min < 1e-9
      ? values.map(() => 50)
      : values.map((v) => Math.round(((v - min) / (max - min)) * 100));
  return `{l:${normalized.join(",")}}`;
}

export function peerRank(
  indicatorId: string,
  latest: CountryComparisonRow,
  countryCodes: string[],
  country = "PHL",
): PeerRank | null {
  const self = numeric(latest[country]);
  if (self === null || !countryCodes.includes(country)) return null;
  const ranked = countryCodes
    .map((code) => numeric(latest[code]))
    .filter((v): v is number => v !== null);
  if (ranked.length < 2) return null;
  const style = PEER_RANK_STYLE[indicatorId];
  const sorted = [...ranked].sort((a, b) => (style?.ascending === false ? b - a : a - b));
  return {
    rank: sorted.indexOf(self) + 1,
    total: ranked.length,
    descriptor: style?.descriptor ?? null,
  };
}
