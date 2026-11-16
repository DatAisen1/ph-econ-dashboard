import Link from "next/link";
import { formatDateLabel } from "@/lib/format";

export default function Hero({ latestPeriod, yoyPercent, yoyReferencePeriod }: {
  latestPeriod: string | null;
  yoyPercent: number | null;
  yoyReferencePeriod: string | null;
}) {
  const hasComparison = yoyPercent !== null && Number.isFinite(yoyPercent) && yoyReferencePeriod !== null;
  const equivalent = hasComparison ? new Intl.NumberFormat("en-PH", { maximumFractionDigits: 0 }).format(1000 * (1 + yoyPercent / 100)) : null;
  const referenceLabel = yoyReferencePeriod ? formatDateLabel(yoyReferencePeriod) : "";

  return (
    <section aria-labelledby="hero-title" className="border-b border-grid">
      <div className="hero-layout mx-auto max-w-7xl px-4 sm:px-6">
        <div>
          <p className="eyebrow">A view of the Philippine economy</p>
          <h1 id="hero-title" className="hero-title">
            <span>The bigger picture.</span>{" "}
            <span className="hero-home">Closer to home.</span>
          </h1>
          <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-muted sm:text-base">
            Understand how prices are changing, compare regions, and see what the numbers mean for your household.
          </p>
          <div className="hero-actions">
            <a href="#dashboard" className="button-primary">Explore the data <span aria-hidden="true">↓</span></a>
            <Link href="/calculator" className="hero-secondary">Check your household inflation</Link>
          </div>
          <p className="mt-5 text-[11px] leading-relaxed text-muted">Public data from PSA OpenSTAT and the World Bank.</p>
        </div>
        <aside className="observation" aria-label="Latest national snapshot">
          <span aria-hidden="true" className="observation-corner -left-1.5 -top-1.5 border-l border-t" />
          <span aria-hidden="true" className="observation-corner -right-1.5 -top-1.5 border-r border-t" />
          <span aria-hidden="true" className="observation-corner -bottom-1.5 -left-1.5 border-b border-l" />
          <span aria-hidden="true" className="observation-corner -bottom-1.5 -right-1.5 border-b border-r" />
          <div className="observation-header">
            <p className="flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-hero-accent" />Latest national snapshot</p>
            {latestPeriod && <time className="tnum shrink-0" dateTime={latestPeriod}>{formatDateLabel(latestPeriod)}</time>}
          </div>
          <div className="observation-summary">
            <p className="observation-value tnum">{hasComparison ? `${yoyPercent > 0 ? "+" : ""}${yoyPercent.toFixed(1)}%` : "—"}</p>
            <p className="observation-context">Year-over-year inflation<br />{hasComparison ? `Compared with ${formatDateLabel(yoyReferencePeriod)}` : "Annual comparison unavailable"}</p>
          </div>
          <p className="observation-example">
            {equivalent ? <>A ₱1,000 basket in {referenceLabel} costs about <strong className="font-semibold text-hero-ink">₱{equivalent}</strong> in {latestPeriod ? formatDateLabel(latestPeriod) : "the latest observation"}.</> : "Choose a month in the dashboard to explore the available price observations."}
          </p>
        </aside>
      </div>
    </section>
  );
}
