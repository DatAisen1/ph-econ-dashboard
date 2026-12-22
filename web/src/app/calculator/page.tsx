import type { Metadata } from "next";
import Link from "next/link";
import weightsData from "../../../public/data/ph_weights.json";
import commodityData from "../../../public/data/ph_commodity.json";
import exportMetadata from "../../../public/data/metadata.json";
import { packCommodityData } from "@/lib/commodityPayload";
import CalculatorView from "@/features/calculator/CalculatorView";
import DataProvenance from "@/components/DataProvenance";
import LastUpdated from "@/components/LastUpdated";
import type { ExportMetadata, PhCommodityRecord, PhWeightsRecord } from "@/lib/types";
import { assertPhCommodityData, assertPhWeightsData } from "@/lib/dataGuards";

export const metadata: Metadata = {
  title: "Personal inflation calculator",
  description:
    "Estimate your own inflation rate: enter what your household spends per category and see your personal CPI compared to the official Philippine rate, by region.",
};

assertPhWeightsData(weightsData);
assertPhCommodityData(commodityData);
const weights = weightsData as PhWeightsRecord[];
const commodity = commodityData as PhCommodityRecord[];
const meta = exportMetadata as ExportMetadata;

export default function CalculatorPage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="page-heading">
        <h1 className="page-title">Personal inflation calculator</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          The official CPI measures an average basket. If you spend more on food or rent than the
          average Filipino household, your personal inflation rate is different. Enter your monthly
          spending below and compare. The official figures come from the{" "}
          <Link href="/dashboard" className="text-accent underline underline-offset-2">
            CPI dashboard
          </Link>
          .
        </p>
        <div className="mt-3">
          <LastUpdated isoTimestamp={meta.exported_at_utc} />
        </div>
      </div>

      <CalculatorView weights={weights} commodity={packCommodityData(commodity)} />
      <DataProvenance
        source="Philippine Statistics Authority OpenSTAT"
        sourceUrl="https://openstat.psa.gov.ph"
        dataset="CPI 2018-base weights and division indices"
        frequency="Monthly"
        latestObservation={commodity.at(-1)?.date ?? ""}
        refreshedAt={meta.exported_at_utc}
      />
    </main>
  );
}
