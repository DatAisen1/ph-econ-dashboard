import type { Metadata } from "next";
import countryData from "../../../public/data/country_comparison.json";
import exportMetadata from "../../../public/data/metadata.json";
import CompareView from "@/features/compare/CompareView";
import DataProvenance from "@/components/DataProvenance";
import LastUpdated from "@/components/LastUpdated";
import type { CountryComparisonData, ExportMetadata } from "@/lib/types";
import { assertCountryComparisonData } from "@/lib/dataGuards";

export const metadata: Metadata = {
  title: "Compare regional economies",
  description:
    "Philippine GDP, inflation, unemployment, and GDP per person compared with Indonesia, Thailand, Vietnam, and South Korea. World Bank Open Data, refreshed daily.",
};

assertCountryComparisonData(countryData);
const data = countryData as CountryComparisonData;
const meta = exportMetadata as ExportMetadata;
const latestYear = Math.max(
  ...Object.values(data).flatMap((indicator) => indicator.series.map((row) => row.year)),
);

export default function ComparePage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="page-heading">
        <h1 className="page-title">Philippines and regional peers</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          GDP, inflation, unemployment, and GDP per person against Indonesia, Thailand, Vietnam, and South Korea.
        </p>
        <div className="mt-3">
          <LastUpdated isoTimestamp={meta.exported_at_utc} />
        </div>
      </div>

      <CompareView data={data} />
      <DataProvenance
        source="World Bank Open Data"
        sourceUrl="https://data.worldbank.org"
        dataset="Macroeconomic indicators"
        frequency="Annual"
        latestObservation={String(latestYear)}
        refreshedAt={meta.exported_at_utc}
      />
    </main>
  );
}