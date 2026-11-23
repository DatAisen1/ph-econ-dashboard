"use client";

import { unpackCommodityData, type CommodityPayload } from "@/lib/commodityPayload";
import { useMemo, useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import type { PhWeightsRecord } from "@/lib/types";
import {
  amountsFromWeights,
  buildPersonalIndexSeries,
  divisionYoys,
  latestYoy,
  sharesFromAmounts,
  totalAmount,
  type BasketAmounts,
} from "@/lib/personalInflation";
import { COMMODITY_LABELS, COMMODITY_SHORT_LABELS, DIVISION_KEYS } from "@/lib/commodities";
import { downloadCsv } from "@/lib/chartExport";
import { usePngExport } from "@/lib/useChartExport";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";
import { formatDateLabel } from "@/lib/format";
import {
  AXIS_TICK,
  CHART_MARGIN,
  CURSOR_STYLE,
  GRID_STROKE,
  TOOLTIP_LABEL_STYLE,
  TOOLTIP_STYLE,
  yearlyTicks,
} from "@/lib/chartStyles";
import ChartErrorBoundary from "@/components/ui/ChartErrorBoundary";
import ChartMenu from "@/components/ui/ChartMenu";
import EmptyState from "@/components/ui/EmptyState";
import Panel from "@/components/ui/Panel";

const DEFAULT_BUDGET = 25000;

// Amounts are edited as raw strings so typing "1,234.5" or clearing the
// field doesn't snap the input back mid-edit; they're parsed only when
// the math needs numbers.
type AmountDrafts = Record<string, string>;

function draftsFromAmounts(amounts: BasketAmounts): AmountDrafts {
  const drafts: AmountDrafts = {};
  for (const key of DIVISION_KEYS) {
    drafts[key] = amounts[key] > 0 ? String(Math.round(amounts[key])) : "";
  }
  return drafts;
}

function parseDrafts(drafts: AmountDrafts): BasketAmounts {
  const amounts = {} as BasketAmounts;
  for (const key of DIVISION_KEYS) {
    const parsed = parseFloat(drafts[key] ?? "");
    amounts[key] = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return amounts;
}

function peso(value: number): string {
  return `\u20B1${Intl.NumberFormat("en-PH", { maximumFractionDigits: 0 }).format(value)}`;
}

export default function CalculatorView({
  weights,
  commodity: packedCommodity,
}: {
  weights: PhWeightsRecord[];
  commodity: CommodityPayload;
}) {
  const commodity = useMemo(() => unpackCommodityData(packedCommodity), [packedCommodity]);
  const reduceMotion = usePrefersReducedMotion();
  const geographies = useMemo(
    () =>
      weights
        .map((row) => row.geolocation_name)
        .sort((a, b) => (a === "PHILIPPINES" ? -1 : b === "PHILIPPINES" ? 1 : a.localeCompare(b))),
    [weights],
  );

  const [region, setRegion] = useState("PHILIPPINES");
  const [budget, setBudget] = useState(DEFAULT_BUDGET);
  const [budgetDraft, setBudgetDraft] = useState(String(DEFAULT_BUDGET));
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<AmountDrafts>(() =>
    draftsFromAmounts(amountsFromWeights(weights.find((w) => w.geolocation_name === "PHILIPPINES"), DEFAULT_BUDGET)),
  );
  const { containerRef, isExporting, exportError, handlePngExport } = usePngExport("personal-inflation.png");

  const geoRows = useMemo(
    () => commodity.filter((row) => row.geolocation_name === region),
    [commodity, region],
  );

  const amounts = useMemo(() => parseDrafts(drafts), [drafts]);
  const total = useMemo(() => totalAmount(amounts), [amounts]);
  const shares = useMemo(() => sharesFromAmounts(amounts), [amounts]);
  const series = useMemo(
    () => (shares ? buildPersonalIndexSeries(geoRows, shares) : []),
    [geoRows, shares],
  );
  const personal = useMemo(() => latestYoy(series, "personal"), [series]);
  const official = useMemo(() => latestYoy(series, "official"), [series]);
  const divYoy = useMemo(() => divisionYoys(geoRows), [geoRows]);
  const calcTicks = useMemo(() => yearlyTicks(series.map((point) => point.date)), [series]);

  function refill(nextRegion: string, nextBudget: number) {
    const row = weights.find((w) => w.geolocation_name === nextRegion);
    setDrafts(draftsFromAmounts(amountsFromWeights(row, nextBudget)));
  }

  function handleRegionChange(nextRegion: string) {
    setRegion(nextRegion);
    refill(nextRegion, budget);
  }

  function handleBudgetChange(raw: string) {
    const nextBudget = raw.trim() === "" ? 0 : Number(raw);
    if (!Number.isFinite(nextBudget) || nextBudget < 0) {
      setBudgetError("Enter a monthly amount of zero or more.");
      return;
    }
    setBudgetError(null);
    if (nextBudget === budget) return;
    if (nextBudget === 0) {
      setBudget(0);
      refill(region, 0);
      return;
    }
    // Rescale the current basket so changing the budget keeps the user's
    // customized proportions rather than snapping back to official ones.
    const currentTotal = totalAmount(parseDrafts(drafts));
    if (currentTotal <= 0) {
      setBudget(nextBudget);
      refill(region, nextBudget);
      return;
    }
    const scale = nextBudget / currentTotal;
    const next: AmountDrafts = {};
    for (const key of DIVISION_KEYS) {
      const parsed = parseFloat(drafts[key] ?? "");
      next[key] = Number.isFinite(parsed) && parsed > 0 ? String(Math.round(parsed * scale)) : "";
    }
    setBudget(nextBudget);
    setDrafts(next);
  }

  const rawDelta =
    personal && official ? personal.change.percent - official.change.percent : null;
  // Snap sub-0.05pp differences to 0 so the display doesn't show "-0.0".
  const delta = rawDelta !== null && Math.abs(rawDelta) >= 0.05 ? rawDelta : rawDelta !== null ? 0 : null;

  return (
    <div className="space-y-4">
      {/* Controls */}
      <Panel>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:gap-8">
          <label className="block">
            <span className="mb-1.5 block caption">Region</span>
            <select
              value={region}
              onChange={(event) => handleRegionChange(event.target.value)}
              className="select w-full sm:max-w-80"
              aria-describedby="region-help"
            >
              {geographies.map((geo) => (
                <option key={geo} value={geo}>
                  {geo}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block caption">
              Monthly household spending
            </span>
            <input
              type="number"
              inputMode="decimal"
              min={0}
              step={500}
              value={budgetDraft}
              onChange={(event) => { setBudgetDraft(event.target.value); setBudgetError(null); }}
              onBlur={(event) => handleBudgetChange(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur(); }}
              aria-invalid={budgetError ? true : undefined}
              aria-describedby="budget-help budget-error"
              className="tnum inline-flex min-h-[44px] pointer-fine:min-h-[40px] w-full items-center rounded-xl border border-ink/15 bg-panel px-3 text-sm text-ink transition-colors hover:border-institutional sm:w-40"
              aria-label="Monthly household spending in pesos"
            />
          </label>
          <button
            type="button"
            onClick={() => refill(region, budget)}
            className="inline-flex min-h-[44px] items-center rounded-full border border-ink/12 px-4 text-[13px] text-muted transition-colors hover:border-ink/30 hover:text-ink pointer-fine:min-h-9"
          >
            Reset to official basket
          </button>
        </div>
        <div className="mt-3 space-y-1 text-xs leading-relaxed text-muted">
          <p id="budget-help">Your basket rescales when you leave the spending field or press Enter.</p>
          <p id="region-help">Changing region restores that region&apos;s official spending shares.</p>
          <p id="budget-error" role="status" className="min-h-4 text-alert">{budgetError}</p>
        </div>
      </Panel>

      {/* Result tiles */}
      {shares === null ? (
        <EmptyState
          title="Enter your spending"
          message="Add a monthly amount to at least one category below to see your personal inflation rate."
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="card border-accent/30 bg-accent/5 p-4">
            <p className="caption">
              Your personal inflation
            </p>
            <p className="mt-1.5 tnum text-[32px] font-semibold tracking-[-0.03em] text-ink">
              {personal ? `${personal.change.percent.toFixed(1)}%` : "n/a"}
            </p>
            {personal && (
              <p className="mt-1 tnum text-xs text-muted">
                YoY to {formatDateLabel(personal.currentDate)}
              </p>
            )}
          </div>
          <div className="card p-4">
            <p className="caption">
              Official CPI, {region === "PHILIPPINES" ? "national" : region}
            </p>
            <p className="mt-1.5 tnum text-[32px] font-semibold tracking-[-0.03em] text-muted">
              {official ? `${official.change.percent.toFixed(1)}%` : "n/a"}
            </p>
            {official && (
              <p className="mt-1 tnum text-xs text-muted">
                YoY to {formatDateLabel(official.currentDate)}
              </p>
            )}
          </div>
          <div className="card p-4">
            <p className="caption">Difference from official rate</p>
            <p
              className={`mt-1.5 tnum text-[32px] font-semibold tracking-[-0.03em] ${
                delta !== null && delta > 0.05 ? "text-alert" : "text-accent"
              }`}
            >
              {delta !== null ? `${delta > 0 ? "+" : ""}${delta.toFixed(1)} pp` : "n/a"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {delta !== null && delta > 0.05
                ? "Your basket is outpacing the official rate"
                : delta !== null && delta < -0.05
                  ? "Your basket is below the official rate"
                  : "Roughly in line with the official rate"}
            </p>
          </div>
        </div>
      )}

      {/* Basket editor */}
      <Panel
        title="Your monthly basket"
        subtitle={`Prefilled from the official 2018-base weights for ${region === "PHILIPPINES" ? "the Philippines" : region}. Edit amounts to match your own spending - shares update automatically.`}
      >
        <p id="basket-scroll-help" className="mb-3 text-xs text-muted">Amounts are in Philippine pesos. Swipe or scroll the table to see every column.</p>
        <div role="region" aria-label="Monthly household basket" aria-describedby="basket-scroll-help" tabIndex={0} className="table-scroll overflow-x-auto border-y border-ink/10">
          <table className="basket-table w-full text-sm">
            <caption className="sr-only">Monthly spending, basket shares, and official inflation by category</caption>
            <thead>
              <tr className="caption text-left">
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4 text-right">You spend / month</th>
                <th className="py-3 pr-4 text-right">Your share</th>
                <th className="py-3 text-right">Official YoY{divYoy ? ` (${formatDateLabel(divYoy.date)})` : ""}</th>
              </tr>
            </thead>
            <tbody>
              {DIVISION_KEYS.map((key) => {
                const share = shares ? shares[key] : null;
                const yoy = divYoy ? divYoy.yoy[key] : null;
                return (
                  <tr key={key} className="border-t border-ink/5">
                    <td className="py-2 pr-4">
                      <span className="sm:hidden">{COMMODITY_SHORT_LABELS[key]}</span>
                      <span className="hidden sm:inline">{COMMODITY_LABELS[key]}</span>
                    </td>
                    <td className="py-2 pr-4 text-right">
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        value={drafts[key] ?? ""}
                        placeholder="0"
                        onChange={(event) =>
                          setDrafts((current) => ({ ...current, [key]: event.target.value }))
                        }
                        className="min-h-[44px] w-28 sm:w-32 rounded-xl bg-panel border border-ink/15 px-2 text-right tnum text-sm text-ink transition-colors hover:border-ink/30"
                        aria-label={`Monthly spending on ${COMMODITY_LABELS[key]}`}
                      />
                    </td>
                    <td className="py-2 pr-4 text-right tnum text-muted">
                      {share !== null && share > 0 ? `${share.toFixed(1)}%` : "\u2014"}
                    </td>
                    <td
                      className={`tnum py-2 text-right ${
                        yoy !== null && yoy > 0 ? "text-alert" : "text-muted"
                      }`}
                    >
                      {yoy !== null ? `${yoy > 0 ? "+" : ""}${yoy.toFixed(1)}%` : "\u2014"}
                    </td>
                  </tr>
                );
              })}
              <tr className="border-t border-ink/15 tnum">
                <td className="py-3 pr-4 text-xs text-muted">Total</td>
                <td className="py-3 pr-4 text-right">{peso(total)}</td>
                <td className="py-3 pr-4 text-right">{shares ? "100%" : "\u2014"}</td>
                <td className="py-3 text-right" />
              </tr>
            </tbody>
          </table>
        </div>
      </Panel>

      {/* Personal vs official index */}
      {shares !== null && series.some((point) => point.personal !== null) && (
        <Panel title="Your basket vs official CPI" subtitle="Index level over time (2018 = 100); your basket reweights division indices by your shares">
          <div className="flex flex-wrap items-center justify-end gap-2 mb-2">
            {exportError && (
              <span role="status" className="text-xs text-alert">
                {exportError}
              </span>
            )}
            <ChartMenu
              busy={isExporting}
              label="Personal inflation chart actions"
              items={[
                {
                  label: "Download CSV",
                  onSelect: () =>
                    downloadCsv(
                      "personal-inflation.csv",
                      series.map((point) => ({
                        date: point.date,
                        personal_index: point.personal,
                        official_index: point.official,
                      })),
                    ),
                },
                { label: isExporting ? "Exporting..." : "Download PNG", onSelect: handlePngExport, disabled: isExporting },
              ]}
            />
          </div>
          <ChartErrorBoundary>
            <div
              ref={containerRef}
              className="w-full h-64 sm:h-80"
              role="img"
              aria-label={`Personal vs official CPI index for ${region === "PHILIPPINES" ? "the Philippines" : region}. Personal inflation YoY ${personal ? `${personal.change.percent.toFixed(1)}%` : "unavailable"}, official ${official ? `${official.change.percent.toFixed(1)}%` : "unavailable"}.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={CHART_MARGIN}>
                  <CartesianGrid stroke={GRID_STROKE} vertical={false} />
                  <XAxis
                    dataKey="date"
                    ticks={calcTicks}
                    tickFormatter={(value: string) => value.slice(0, 4)}
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <YAxis
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    domain={["auto", "auto"]}
                    width={44}
                  />
                  <Tooltip
                    cursor={CURSOR_STYLE}
                    labelFormatter={(value) => formatDateLabel(String(value))}
                    contentStyle={TOOLTIP_STYLE}
                    labelStyle={TOOLTIP_LABEL_STYLE}
                  />
                  <Legend wrapperStyle={{ fontFamily: "var(--font-sans)", fontSize: 13 }} />
                  <Line
                    type="monotone"
                    dataKey="personal"
                    name="Your basket"
                    stroke="var(--orange)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    dot={false}
                    connectNulls
                    isAnimationActive={!reduceMotion}
                  />
                  <Line
                    type="monotone"
                    dataKey="official"
                    name={`Official CPI (${region === "PHILIPPINES" ? "national" : region})`}
                    stroke="var(--blue)"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    dot={false}
                    connectNulls
                    isAnimationActive={!reduceMotion}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </ChartErrorBoundary>
        </Panel>
      )}

      {/* Methodology notes - the honest-limits section */}
      <div className="card max-w-3xl space-y-3 p-4 text-sm text-muted sm:p-5">
        <p>
          Your personal index reweights each month&apos;s published division indices by your
          spending shares - the same Laspeyres-style math behind the official number, but with
          your basket instead of PSA&apos;s.
        </p>
        <p>
          Weights are 2018-base PSA expenditure weights (PSA rebases roughly every six years).
          Negros Island Region has no 2018-base weights - it was created in 2024 - so it
          doesn&apos;t appear in the region list.
        </p>
        <p>
          This works at the 13-division level only: within a division, what you buy still isn&apos;t
          captured (rice vs. meat inside &quot;Food&quot;, for example). It&apos;s an estimate of how
          inflation feels for your spending mix, not a replacement for the official rate.
        </p>
      </div>
    </div>
  );
}
