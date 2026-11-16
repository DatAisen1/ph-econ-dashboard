import phDetailData from "../../public/data/ph_detail.json";
import regionsGeoJson from "../../public/data/ph_regions.json";
import phCommodityData from "../../public/data/ph_commodity.json";
import phWeightsData from "../../public/data/ph_weights.json";
import metadata from "../../public/data/metadata.json";
import { packCommodityData } from "@/lib/commodityPayload";
import { getCpiOverviewMetrics } from "@/lib/cpiMetrics";
import DashboardExperience from "@/features/cpi/DashboardExperience";
import Hero from "@/components/Hero";
import type {
  ExportMetadata,
  PhCommodityRecord,
  PhDetailRecord,
  PhWeightsRecord,
  RegionGeoJson,
} from "@/lib/types";
import { assertPhCommodityData, assertPhDetailData, assertPhWeightsData } from "@/lib/dataGuards";

// Validate at module scope so a corrupt daily refresh fails `next build`
// rather than shipping an empty dashboard (see lib/dataGuards.ts).
assertPhDetailData(phDetailData);
assertPhCommodityData(phCommodityData);
assertPhWeightsData(phWeightsData);
const phDetail = phDetailData as PhDetailRecord[];
const phCommodity = packCommodityData(phCommodityData);
const phWeights = phWeightsData as PhWeightsRecord[];
const meta = metadata as ExportMetadata;
const regions = regionsGeoJson as unknown as RegionGeoJson;
// Latest national YoY for the hero viewfinder - same metric the KPI
// section computes, just evaluated once at build/request time.
const heroMetrics = getCpiOverviewMetrics(
  phDetail,
  phCommodityData as unknown as PhCommodityRecord[],
);

export default function Home() {
  return (
    <main id="main-content" tabIndex={-1}>
      <Hero
        latestPeriod={heroMetrics.latestDate}
        yoyPercent={heroMetrics.yoy?.percent ?? null}
        yoyReferencePeriod={heroMetrics.yoyDate}
      />
      <div id="dashboard" tabIndex={-1} className="mx-auto max-w-7xl scroll-mt-28 px-4 py-8 sm:px-6 sm:py-10">
        <DashboardExperience
          phDetail={phDetail}
          phCommodity={phCommodity}
          phWeights={phWeights}
          regions={regions}
          metadata={meta}
        />
      </div>
    </main>
  );
}