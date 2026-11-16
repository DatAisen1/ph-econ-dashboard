"use client";

import { useQueryState } from "@/lib/useQueryState";
import EmptyState from "@/components/ui/EmptyState";
import { useState } from "react";
import CountryComparisonChart, { COUNTRY_COLORS } from "@/features/compare/CountryComparisonChart";
import ChartErrorBoundary from "@/components/ui/ChartErrorBoundary";
import Chip from "@/components/ui/Chip";
import Panel from "@/components/ui/Panel";
import { getIndicatorMetadata } from "@/lib/indicatorMetadata";
import { ordinal, peerRank } from "@/lib/plainLanguage";
import type { CountryComparisonData } from "@/lib/types";

const COUNTRY_NAMES: Record<string, string> = {
  PHL: "Philippines",
  IDN: "Indonesia",
  THA: "Thailand",
  VNM: "Vietnam",
  KOR: "South Korea",
};

function formatValue(value: number, format: "percent" | "usd" | "constant-usd"): string {
  if (format === "percent") return `${value.toFixed(1)}%`;
  return `$${Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
}

export default function CompareView({ data }: { data: CountryComparisonData }) {
  const indicatorCodes = Object.keys(data);
  const { query, updateQuery } = useQueryState();
  const requested = query.get("indicator") ?? "";
  const selected = indicatorCodes.includes(requested) ? requested : indicatorCodes[0];
  const allCountries = Object.keys(data[selected]?.series.at(-1) ?? {}).filter((key) => key !== "year");
  const countryQuery = query.get("countries");
  const selectedCountries = countryQuery === null ? allCountries : [...new Set(countryQuery.split(","))].filter((code) => allCountries.includes(code));
  const [resetToken, setResetToken] = useState(0);

  const indicator = data[selected];
  const indicatorMetadata = getIndicatorMetadata(selected);
  const series = indicator.series;
  const latest = series[series.length - 1];
  const previous = series.length > 1 ? series[series.length - 2] : null;
  const rank = latest ? peerRank(selected, latest, selectedCountries) : null;
  const phlValue = latest?.PHL;

  function selectIndicator(code: string) {
    updateQuery({ indicator: code === indicatorCodes[0] ? null : code, countries: null });
  }

  function toggleCountry(code: string) {
    const next = selectedCountries.includes(code) ? selectedCountries.filter((value) => value !== code) : [...selectedCountries, code];
    updateQuery({ countries: next.length === allCountries.length ? null : next.join(",") });
  }

  function resetFilters() {
    updateQuery({ indicator: null, countries: null });
    setResetToken((value) => value + 1);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {indicatorCodes.map((code) => (
          <Chip
            key={code}
            label={getIndicatorMetadata(code).name}
            active={code === selected}
            color={code === selected ? "var(--blue)" : undefined}
            onClick={() => selectIndicator(code)}
          />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="mr-1 caption">Countries</span>
        {allCountries.map((code) => (
          <Chip
            key={code}
            label={COUNTRY_NAMES[code] ?? code}
            active={selectedCountries.includes(code)}
            color={COUNTRY_COLORS[code]}
            onClick={() => toggleCountry(code)}
          />
        ))}
        <button type="button" onClick={resetFilters} className="ml-auto inline-flex min-h-[44px] items-center rounded-full border border-ink/12 px-4 text-[13px] text-muted transition-colors hover:border-ink/30 hover:text-ink pointer-fine:min-h-9">Reset filters</button>
      </div>

      <p className="max-w-3xl text-sm leading-relaxed text-muted">
        {indicatorMetadata.whatItMeans} {indicatorMetadata.description} These are annual observations, so the latest year is compared with the preceding year where shown.
      </p>

      {rank && latest && typeof phlValue === "number" && (
        <p className="text-sm font-medium text-ink">
          {rank.descriptor
            ? `The Philippines has the ${ordinal(rank.rank)}-${rank.descriptor} among the ${rank.total} selected economies \u2014 ${formatValue(phlValue, indicatorMetadata.format)} in ${latest.year}.`
            : `The Philippines ranks ${ordinal(rank.rank)} of ${rank.total} selected economies on this measure.`}
        </p>
      )}

      {latest && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {Object.keys(latest)
            .filter((key) => selectedCountries.includes(key) && typeof latest[key] === "number")
            .map((countryCode) => {
              const currentValue = latest[countryCode] as number;
              const previousValue = previous?.[countryCode];
              const difference = typeof previousValue === "number" ? currentValue - previousValue : null;
              return (
                <div key={countryCode} className="card p-4">
                  <p className="caption">{COUNTRY_NAMES[countryCode] ?? countryCode}</p>
                  <p className="tnum mt-1 text-2xl font-semibold tracking-[-0.02em]">{formatValue(currentValue, indicatorMetadata.format)}</p>
                  <p className="mt-1 text-xs text-muted">
                    {latest.year} &middot; {indicatorMetadata.unit}
                  </p>
                  {difference !== null && previous && (
                    <p className="tnum mt-0.5 text-[11px] text-muted">
                      vs. {previous.year}: {difference >= 0 ? "+" : ""}{difference.toFixed(1)} {indicatorMetadata.format === "percent" ? "pts" : indicatorMetadata.unit}
                    </p>
                  )}
                </div>
              );
            })}
        </div>
      )}

      {selectedCountries.length === 0 ? (
        <EmptyState
          title="Choose economies to compare"
          message="Select at least one economy above, or restore the default comparison."
          action={<button type="button" className="button-neutral" onClick={resetFilters}>Reset filters</button>}
        />
      ) : <Panel
        title={indicatorMetadata.chartTitle}
        subtitle={`${indicatorMetadata.chartSubtitle} Unit: ${indicatorMetadata.unit}. Source: ${indicatorMetadata.source}.`}
      >
        <ChartErrorBoundary label="Country comparison chart">
          <CountryComparisonChart
            key={resetToken}
            series={series}
            indicatorId={selected}
            indicatorMetadata={indicatorMetadata}
            selectedCountries={selectedCountries}
          />
        </ChartErrorBoundary>
      </Panel>}
    </div>
  );
}