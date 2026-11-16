"use client";

import { createContext, useContext, useMemo } from "react";
import { useQueryState } from "@/lib/useQueryState";
import type { MapMetric } from "@/features/cpi/PhZoneMap";

export type DashboardFiltersValue = {
  availablePeriods: string[];
  selectedPeriod: string;
  selectedRegion: string | null;
  metric: MapMetric;
  setSelectedPeriod: (period: string) => void;
  setSelectedRegion: (region: string | null) => void;
  setMetric: (metric: MapMetric) => void;
  resetFilters: () => void;
};

const DashboardFiltersContext = createContext<DashboardFiltersValue | null>(null);

export function DashboardFiltersProvider({
  availablePeriods,
  availableRegions,
  children,
}: {
  availablePeriods: string[];
  availableRegions: string[];
  children: React.ReactNode;
}) {
  const latestPeriod = availablePeriods.at(-1) ?? "";
  const { query, updateQuery } = useQueryState();
  const requestedPeriod = query.get("period") ?? "";
  const requestedRegion = query.get("region") ?? "";
  const requestedMetric = query.get("metric");
  const selectedPeriod = availablePeriods.includes(requestedPeriod) ? requestedPeriod : latestPeriod;
  const selectedRegion = availableRegions.includes(requestedRegion) ? requestedRegion : null;
  const metric: MapMetric = requestedMetric === "yoy" || requestedMetric === "mom" ? requestedMetric : "index";

  const value = useMemo(() => ({
    availablePeriods, selectedPeriod, selectedRegion, metric,
    setSelectedPeriod: (period: string) => updateQuery({ period: period === latestPeriod ? null : period }),
    setSelectedRegion: (region: string | null) => updateQuery({ region }),
    setMetric: (next: MapMetric) => updateQuery({ metric: next === "index" ? null : next }),
    resetFilters: () => updateQuery({ period: null, region: null, metric: null }),
  }), [availablePeriods, latestPeriod, metric, selectedPeriod, selectedRegion, updateQuery]);

  return <DashboardFiltersContext.Provider value={value}>{children}</DashboardFiltersContext.Provider>;
}

export function useDashboardFilters(): DashboardFiltersValue {
  const context = useContext(DashboardFiltersContext);
  if (!context) throw new Error("useDashboardFilters must be used within DashboardFiltersProvider");
  return context;
}
