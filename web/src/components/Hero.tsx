import type { ReactNode } from "react";
import Link from "next/link";
import { formatDateLabel } from "@/lib/format";

export default function Hero({ latestPeriod, yoyPercent, yoyReferencePeriod, children, explanation }: {
  children?: ReactNode;
  explanation?: string | null;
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
        <div className="hero-intro">
          <p className="eyebrow">Philippine prices · Weekly briefing</p>
          <h1 id="hero-title" className="hero-title">
            <span>The bigger picture.</span>{" "}
            <span className="hero-home">Closer to home.</span>
          </h1>
          <p className="mt-3 max-w-2xl text-muted">Start with the national picture below. Then check your region or see how your own spending compares.</p>
          <a href="#dashboard" className="button-primary mt-4">Explore the data</a>
        </div>
        <aside className="observation" aria-label="Latest national observation">
          <span aria-hidden="true" className="observation-corner -left-1.5 -top-1.5 border-l border-t" />
          <span aria-hidden="true" className="observation-corner -right-1.5 -top-1.5 border-r border-t" />
          <span aria-hidden="true" className="observation-corner -bottom-1.5 -left-1.5 border-b border-l" />
          <span aria-hidden="true" className="observation-corner -bottom-1.5 -right-1.5 border-b border-r" />
          <div className="observation-header">
            <p className="flex items-center gap-2"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-hero-accent" />Latest national observation</p>
            {latestPeriod && <time className="tnum shrink-0" dateTime={latestPeriod}>{formatDateLabel(latestPeriod)}</time>}
          </div>
          <div className="observation-summary">
            <p className="observation-value tnum">{hasComparison ? `${yoyPercent > 0 ? "+" : ""}${yoyPercent.toFixed(1)}%` : "—"}</p>
            <p className="observation-context">Change in prices over one year<br />{hasComparison ? `Compared with ${formatDateLabel(yoyReferencePeriod)}` : "Annual comparison unavailable"}</p>
          </div>
          <p className="observation-example">
            {equivalent ? <>A ₱1,000 basket in {referenceLabel} costs about <strong className="font-semibold text-hero-ink">₱{equivalent}</strong> in {latestPeriod ? formatDateLabel(latestPeriod) : "the latest observation"}.</> : "A national basket estimate is unavailable without an annual comparison."}
          <br /><span>National estimate · PSA CPI</span><br /><Link href="/calculator" className="button-primary mt-3">Estimate your household inflation</Link>
          </p>
          {explanation && <p className="mt-3 text-sm text-hero-muted">{explanation}</p>}
        </aside>
        <div className="briefing-chart">{children}</div>
      </div>
    </section>
  );
}
