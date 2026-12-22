import Link from "next/link";
import DottedMapArtwork from "@/components/DottedMapArtwork";
import regionsGeoJson from "../../public/data/ph_regions.json";
import phDetailData from "../../public/data/ph_detail.json";
import { getRegionYoySnapshot } from "@/lib/cpiMetrics";
import type { PhDetailRecord, RegionGeoJson } from "@/lib/types";

const tools = [
  { number: "01", title: "Explore consumer prices", text: "Follow national CPI trends and explore changes across regions and commodity groups.", href: "/dashboard", action: "Open CPI dashboard", kind: "trend" },
  { number: "02", title: "Compare economies", text: "Explore World Bank indicators across the Philippines and regional peers.", href: "/compare", action: "Compare countries", kind: "compare" },
  { number: "03", title: "Estimate your inflation", text: "Adjust your household spending basket to see an estimate based on your own spending mix.", href: "/calculator", action: "Open calculator", kind: "basket" },
];

const regions = regionsGeoJson as unknown as RegionGeoJson;
const regionNames = regions.features.map((feature) => feature.properties.psa_geolocation_name);
const regionStats = getRegionYoySnapshot(phDetailData as PhDetailRecord[], regionNames);

function ToolArtwork({ kind }: { kind: string }) {
  return (
    <svg viewBox="0 0 260 112" className="tool-art" fill="none" aria-hidden="true">
      <path d="M0 28H260 M0 56H260 M0 84H260 M52 0V112 M104 0V112 M156 0V112 M208 0V112" stroke="currentColor" opacity=".12" />
      {kind === "trend" && <><path d="M14 90L53 71L86 77L125 43L160 52L201 25L245 14" stroke="currentColor" strokeWidth="3" /><circle cx="201" cy="25" r="5" fill="#f25c1f" /></>}
      {kind === "compare" && [38, 63, 49, 82, 70, 94].map((h, i) => <rect key={i} x={20 + i * 39} y={108 - h} width="24" height={h} rx="4" fill="currentColor" opacity={.45 + i * .1} />)}
      {kind === "basket" && <><circle cx="130" cy="56" r="39" stroke="currentColor" strokeWidth="12" opacity=".28" /><path d="M130 17A39 39 0 0 1 168 66" stroke="currentColor" strokeWidth="12" /><path d="M168 66A39 39 0 0 1 111 90" stroke="#f25c1f" strokeWidth="12" /></>}
    </svg>
  );
}

export default function LandingPage() {
  return (
    <main id="main-content" tabIndex={-1} className="landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <DottedMapArtwork stats={regionStats} />
        <div className="landing-hero-inner">
          <div className="landing-intro">
            <p className="landing-kicker"><span /> Philippine economic briefing</p>
            <h1 id="landing-title">The bigger picture.<br /><em>Closer to home.</em></h1>
            <p className="landing-lead">Explore Philippine consumer prices, compare regional trends, and understand what inflation means for your household.</p>
            <div className="landing-actions">
              <Link href="/dashboard" className="landing-primary">Explore dashboard <span aria-hidden="true">↗</span></Link>
              <a href="#overview" className="landing-secondary">Discover Tanaw <span aria-hidden="true">↓</span></a>
            </div>
          </div>
        </div>
        <div className="landing-hero-foot"><span>Tanaw / Public statistics</span><span>PSA OpenSTAT · World Bank</span></div>
      </section>

      <section id="overview" className="landing-overview landing-section">
        <div className="landing-section-inner overview-grid">
          <p className="landing-label">01 / About Tanaw</p>
          <div>
            <h2>Public statistics, made easier to explore.</h2>
            <p>Tanaw brings Philippine price data into one clear view. Start with the national picture, then explore your region, spending categories, and comparisons with other economies.</p>
            <Link href="/about" className="landing-text-link">Read about the data <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>

      <section id="tools" className="landing-section landing-tools">
        <div className="landing-section-inner">
          <div className="landing-section-heading"><p className="landing-label">02 / Explore the tools</p><h2>Choose your view.</h2></div>
          <div className="landing-cards">
            {tools.map(tool => <article key={tool.kind} className="landing-card">
              <div className="tool-art-wrap"><ToolArtwork kind={tool.kind} /></div>
              <div className="landing-card-content">
                <p className="landing-label">{tool.number} / Tool</p>
                <h3>{tool.title}</h3><p>{tool.text}</p>
                <Link href={tool.href} className="landing-text-link">{tool.action} <span aria-hidden="true">↗</span></Link>
              </div>
            </article>)}
          </div>
        </div>
      </section>

      <section id="methodology" className="landing-section landing-method">
        <div className="landing-section-inner overview-grid">
          <p className="landing-label">03 / Data & methodology</p>
          <div><h2>Know the numbers behind the view.</h2>
            <p>Tanaw uses published PSA consumer price data and World Bank indicators. Observation dates and source notes help put each comparison in context.</p>
            <Link href="/about" className="landing-text-link">View sources and methodology <span aria-hidden="true">↗</span></Link>
          </div>
        </div>
      </section>
      <section className="landing-end"><div className="landing-section-inner"><p className="landing-label">Ready to explore?</p><h2>See the latest price trends.</h2><Link href="/dashboard" className="landing-primary">Explore dashboard <span aria-hidden="true">↗</span></Link></div></section>
    </main>
  );
}
