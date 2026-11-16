"use client";

import Link from "next/link";
import { formatDateLabel } from "@/lib/format";
import type { CpiOverviewMetrics, KpiSparkSeries } from "@/lib/cpiMetrics";
import {
  indexAboveBaseCaption,
  indexPesoCaption,
  momCaption,
  toDatatypeExpr,
  yoyCaption,
} from "@/lib/plainLanguage";
import KpiCard from "@/components/ui/KpiCard";

export default function CpiKpiSection({ metrics, sparks }: {
  metrics: CpiOverviewMetrics;
  sparks: KpiSparkSeries;
}) {
  const { latestDate, nationalCpi, yoy, yoyDate, mom, momDate, foodCpi, nationalPrevious, nationalPreviousDate, yoyPrevious, momPrevious, foodPrevious } = metrics;
  const displayDate = latestDate ? formatDateLabel(latestDate) : "Unavailable";

  return (
    <section id="national-overview" tabIndex={-1} aria-label="National CPI indicators for the selected month" className="mb-10">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <KpiCard
          label="National CPI"
          value={nationalCpi === null ? "n/a" : nationalCpi.toFixed(1)}
          spark={toDatatypeExpr(sparks.index)}
          sub={nationalCpi === null ? `2018 = 100 \u00b7 ${displayDate}` : indexPesoCaption(nationalCpi, displayDate)}
          delta={
            nationalCpi !== null && nationalPrevious !== null && nationalPreviousDate
              ? { value: nationalCpi - nationalPrevious, unit: "pts", comparison: formatDateLabel(nationalPreviousDate) }
              : null
          }
        />
        <KpiCard
          label="Year-over-year"
          value={yoy === null ? "n/a" : `${yoy.percent.toFixed(1)}%`}
          spark={toDatatypeExpr(sparks.yoy)}
          sub={yoy !== null && yoyDate ? yoyCaption(yoy.percent, yoyDate) : "Comparison unavailable"}
          delta={
            yoy !== null && yoyPrevious !== null && momDate
              ? { value: yoy.percent - yoyPrevious.percent, unit: "pts", comparison: formatDateLabel(momDate) }
              : null
          }
        />
        <KpiCard
          label="Month-over-month"
          value={mom === null ? "n/a" : `${mom.percent.toFixed(1)}%`}
          spark={toDatatypeExpr(sparks.mom)}
          sub={mom !== null && momDate ? momCaption(mom.percent, momDate) : "Comparison unavailable"}
          delta={
            mom !== null && momPrevious !== null && nationalPreviousDate
              ? { value: mom.percent - momPrevious.percent, unit: "pts", comparison: formatDateLabel(nationalPreviousDate) }
              : null
          }
        />
        <KpiCard
          label="Food CPI"
          value={foodCpi === null ? "n/a" : foodCpi.toFixed(1)}
          spark={toDatatypeExpr(sparks.food)}
          sub={foodCpi === null ? `2018 = 100 \u00b7 ${displayDate}` : indexAboveBaseCaption(foodCpi, displayDate, "Food prices")}
          delta={
            foodCpi !== null && foodPrevious !== null && nationalPreviousDate
              ? { value: foodCpi - foodPrevious, unit: "pts", comparison: formatDateLabel(nationalPreviousDate) }
              : null
          }
        />
      </div>
      <p className="mt-3 text-xs text-muted">
        New to these terms?{" "}
        <Link href="/about#glossary" className="text-accent underline-offset-2 hover:underline">
          What CPI, YoY and MoM actually mean &rarr;
        </Link>
      </p>
    </section>
  );
}
