"use client";

import { useMemo, useState, type ReactNode } from "react";
import { unpackCommodityData, type CommodityPayload } from "@/lib/commodityPayload";
import dynamic from "next/dynamic";
import ChartErrorBoundary from "@/components/ui/ChartErrorBoundary";
import CpiTrendChart from "@/features/cpi/CpiTrendChart";
import DataProvenance from "@/components/DataProvenance";
import LastUpdated from "@/components/LastUpdated";
import SegmentedControlMetric from "@/components/ui/SegmentedControlMetric";
import Panel from "@/components/ui/Panel";
import RegionalMapPanel from "@/features/cpi/RegionalMapPanel";
import { DashboardFiltersProvider, useDashboardFilters } from "@/features/cpi/DashboardFilters";
import { getCpiOverviewMetrics } from "@/lib/cpiMetrics";
import { formatDateLabel } from "@/lib/format";
import type { ExportMetadata, PhCommodityRecord, PhDetailRecord, PhWeightsRecord, RegionGeoJson } from "@/lib/types";

// Split larger charts into separate bundles. They still mount immediately.
const CommodityTrendChart = dynamic(() => import("@/features/cpi/CommodityTrendChart"), {
  loading: () => <div className="h-72 rounded-xl bg-raised p-4" role="status">Loading category trends…</div>,
});
const RegionalComparisonTable = dynamic(() => import("@/features/cpi/RegionalComparisonTable"), {
  loading: () => <div className="h-96 rounded-xl bg-raised p-4" role="status">Loading regional rankings…</div>,
});
const CommodityBreakdownChart = dynamic(() => import("@/features/cpi/CommodityBreakdownChart"), {
  loading: () => <div className="h-80 rounded-xl bg-raised p-4" role="status">Loading categories…</div>,
});

// Chapter header for the dashboard's narrative sections. Each section
// answers one question in plain language, so the page reads top-down:
// what happened -> what's driving it -> where.
function Section({
  id,
  title,
  sub,
  children,
}: {
  id: string;
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <section id={id} tabIndex={-1} aria-labelledby={`${id}-title`} className="scroll-mt-28">
      <div className="mb-4">
        <h2 id={`${id}-title`} className="text-[22px] font-semibold tracking-tight">{title}</h2>
        <p className="caption mt-0.5">{sub}</p>
      </div>
      {children}
    </section>
  );
}

function MonthlyDashboard({
  phDetail,
  phCommodity,
  regions,
  metadata,
}: {
  phDetail: PhDetailRecord[];
  phCommodity: PhCommodityRecord[];
  phWeights: PhWeightsRecord[];
  regions: RegionGeoJson;
  metadata: ExportMetadata;
}) {
  const [showTrends, setShowTrends] = useState(false);
  const { availablePeriods, selectedPeriod, setSelectedPeriod, selectedRegion, setSelectedRegion, metric, setMetric, resetFilters } =
    useDashboardFilters();
  const selectedDetail = useMemo(
    () => phDetail.filter((row) => row.date <= selectedPeriod),
    [phDetail, selectedPeriod],
  );
  const selectedCommodity = useMemo(
    () => phCommodity.filter((row) => row.date <= selectedPeriod),
    [phCommodity, selectedPeriod],
  );
  const metrics = useMemo(
    () => getCpiOverviewMetrics(selectedDetail, selectedCommodity, selectedPeriod),
    [selectedCommodity, selectedDetail, selectedPeriod],
  );
  const periodLabel = selectedPeriod ? formatDateLabel(selectedPeriod) : "Unavailable";
  const regionNames = useMemo(
    () => [
      "PHILIPPINES",
      ...regions.features.map((feature) => feature.properties.psa_geolocation_name),
    ],
    [regions],
  );

  return (
    <>
      {/* Masthead: title + global controls */}
      <div className="mb-5">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div><p className="eyebrow mb-2">Explore the observations</p><h2 className="page-title">What does this mean where you live?</h2></div>
          <div className="mt-1">
            <LastUpdated isoTimestamp={metadata.exported_at_utc} />
          </div>
        </div>
        <div className="dashboard-toolbar rounded-xl border border-grid bg-panel p-4">
          <label className="geography-field flex min-w-0 flex-col gap-1.5">
            <span className="caption">Compare a region</span>
            <select
              value={selectedRegion ?? ""}
              onChange={(event) => setSelectedRegion(event.target.value || null)}
              className="select w-full"
              aria-label="Select dashboard geography"
            >
              <option value="">Philippines (national)</option>
              {regionNames.filter((name) => name !== "PHILIPPINES").map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
          <div className="flex flex-col gap-1">
            <span className="caption">Category &amp; regional measure</span>
            <SegmentedControlMetric value={metric} onChange={setMetric} />
          </div>
          <label className="flex flex-col gap-1">
            <span className="caption">Observation month</span>
            <select
              value={selectedPeriod}
              onChange={(event) => setSelectedPeriod(event.target.value)}
              className="select"
              aria-label="Select dashboard period"
            >
              {[...availablePeriods].reverse().map((period) => (
                <option key={period} value={period}>{formatDateLabel(period)}</option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex min-h-[44px] items-center rounded-full border border-ink/12 px-4 text-[13px] text-muted transition-colors hover:border-ink/30 hover:text-ink pointer-fine:min-h-9"
          >
            Reset filters
          </button>
        </div>
      </div>

      <p className="mb-3 text-xs leading-relaxed text-muted">Exploration for {periodLabel}. {selectedRegion ? `Comparing ${selectedRegion} in the charts below.` : "Choose a region to compare with the national picture."} The filters only change the exploration below; the briefing above stays on the latest national observation.</p>
      <p className="mb-4 rounded-xl bg-raised p-4 text-sm leading-relaxed"><strong>Choose what you want to know.</strong> YoY compares with the same month last year. MoM compares with last month. Index compares with 2018. Regional index rankings do not tell you which region is cheapest.</p>
      <nav aria-label="On this page" className="section-jumps">

        <a href="#price-trends">Long-term detail</a>
        <a href="#spending-categories">Categories</a>
        <a href="#regional-prices">Regions</a>
      </nav>
      {metrics.latestDate && metrics.nationalCpi !== null ? (
        <>



          <div className="space-y-10">
            <Section
              id="regional-prices"
              title="How does your region compare?"
              sub={`${periodLabel} · ${selectedRegion ?? "All regions"} · ${metric === "index" ? "CPI (2018 = 100)" : `${metric.toUpperCase()} (%)`}`}
            >
              <div className="regional-pair grid items-stretch gap-4 lg:grid-cols-2">
                <ChartErrorBoundary label="Regional map">
                  <RegionalMapPanel phDetail={selectedDetail} geojson={regions} metric={metric} />
                </ChartErrorBoundary>

                <Panel
                  title="Regional comparison"
                  subtitle={`${periodLabel} · by ${metric === "index" ? "index level" : metric === "yoy" ? "YoY change" : "MoM change"}`}
                >
                  <ChartErrorBoundary label="Regional comparison table">
                    <RegionalComparisonTable data={selectedDetail} geojson={regions} metric={metric} onMetricChange={setMetric} />
                  </ChartErrorBoundary>
                </Panel>
              </div>
            </Section>
            <Section
              id="spending-categories"
              title="Which parts of your spending changed?"
              sub={`${periodLabel} · ${selectedRegion ?? "Philippines (national)"}`}
            >
              <div className="grid items-stretch gap-4 lg:grid-cols-2">
                <Panel
                  title="Category breakdown"
                  subtitle={metric === "index" ? "Index (2018 = 100) by category" : metric === "yoy" ? "Year-over-year change by category" : "Month-over-month change by category"}
                >
                  <ChartErrorBoundary label="Commodity breakdown chart">
                    <CommodityBreakdownChart data={selectedCommodity} regions={regionNames} />
                  </ChartErrorBoundary>
                </Panel>

                <details className="card p-4"><summary className="cursor-pointer py-2 font-semibold">Explore category trends over time</summary><Panel
                  title="Category trends"
                  subtitle="Division CPI over time vs the all-items line"
                >
                  <ChartErrorBoundary label="Commodity trend chart">
                    <CommodityTrendChart data={selectedCommodity} regions={regionNames} />
                  </ChartErrorBoundary>
                </Panel></details>
              </div>
            </Section>

            <Section
              id="price-trends"
              title="How prices have moved"
              sub={`National CPI and regional comparison through ${periodLabel}.`}
            >
              <p className="mb-3 text-sm text-muted">The CPI index tracks a basket over time: 100 is its 2018 starting point. An index of 140 means that basket costs 40% more than in 2018. It does not compare peso prices between regions.</p>
              <button className="button-neutral mb-4" aria-expanded={showTrends} onClick={() => setShowTrends(!showTrends)}>{showTrends ? "Hide long-term chart" : "Show long-term chart"}</button>
              {showTrends && <Panel
                title="CPI trend"
                subtitle={`Index level (2018 = 100) · ${selectedRegion ? `Philippines vs ${selectedRegion}` : "Philippines"}`}
              >
                <ChartErrorBoundary label="CPI trend chart">
                  <CpiTrendChart data={selectedDetail} highlightKey={selectedRegion} />
                </ChartErrorBoundary>
              </Panel>}
            </Section>

          </div>

          <DataProvenance
            source="Philippine Statistics Authority OpenSTAT"
            sourceUrl="https://openstat.psa.gov.ph"
            dataset="Consumer Price Index"
            frequency="Monthly"
            basePeriod="2018 = 100"
            latestObservation={metrics.latestDate}
            refreshedAt={metadata.exported_at_utc}
          />
        </>
      ) : (
        <p className="text-muted">No data is available for {periodLabel}.</p>
      )}
    </>
  );
}

export default function DashboardExperience(props: {
  phDetail: PhDetailRecord[];
  phCommodity: CommodityPayload;
  phWeights: PhWeightsRecord[];
  regions: RegionGeoJson;
  metadata: ExportMetadata;
}) {
  const phCommodity = useMemo(() => unpackCommodityData(props.phCommodity), [props.phCommodity]);
  const availablePeriods = useMemo(() => [...new Set(props.phDetail.map((row) => row.date))].sort(), [props.phDetail]);
  return (
    <DashboardFiltersProvider availablePeriods={availablePeriods} availableRegions={props.regions.features.map((feature) => feature.properties.psa_geolocation_name)}>
      <MonthlyDashboard {...props} phCommodity={phCommodity} />
    </DashboardFiltersProvider>
  );
}
