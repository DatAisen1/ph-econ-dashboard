import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "About",
  description:
    "Data sources, pipeline, and methodology behind the Philippine CPI dashboard - PSA OpenSTAT and World Bank data, refreshed daily.",
};

export default function AboutPage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="page-heading">
        <h1 className="page-title">About Tanaw</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          A clearer view of Philippine prices, regional economies, and your household spending.
        </p>
      </div>

      <div className="space-y-4">
        <section className="card p-4 sm:p-5">
          <h2 className="text-sm font-semibold tracking-tight mb-2">How to read this site</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-muted">
            <li>
              The CPI index compares today&apos;s prices with 2018, which is set to 100. An index
              of 136 means a typical basket costs about 36% more than in 2018 &mdash; not that
              every item rose by exactly that amount.
            </li>
            <li>
              Year-over-year (YoY) compares with the same month a year ago. This is the
              &ldquo;inflation rate&rdquo; you hear in the news.
            </li>
            <li>
              Month-over-month (MoM) is the latest month&apos;s change alone &mdash; the quickest
              signal of whether price rises are speeding up or easing.
            </li>
            <li>
              Start at the &ldquo;In plain terms&rdquo; summary on the home page, then use the{" "}
              <Link href="/calculator" className="text-accent underline underline-offset-2">
                personal inflation calculator
              </Link>{" "}
              to see what the numbers mean for your own spending.
            </li>
          </ul>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-sm font-semibold tracking-tight mb-2">Data sources</h2>
          <p className="text-sm text-muted leading-relaxed">
            Regional and national Consumer Price Index figures come from the{" "}
            <a
              href="https://openstat.psa.gov.ph"
              className="text-accent underline"
              target="_blank"
              rel="noreferrer"
            >
              Philippine Statistics Authority&apos;s OpenSTAT
            </a>{" "}
            platform (PXWeb API). Cross-country comparison figures - GDP, inflation, unemployment -
            come from the{" "}
            <a
              href="https://data.worldbank.org"
              className="text-accent underline"
              target="_blank"
              rel="noreferrer"
            >
              World Bank Open Data
            </a>{" "}
            API.
          </p>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-sm font-semibold tracking-tight mb-2">How the data gets here</h2>
          <p className="text-sm text-muted leading-relaxed">
            Tanaw displays a saved snapshot of public data. The refresh schedule checks for
            new releases daily; CPI observations are monthly and country comparisons are annual.
            Check the observation period beside each figure and the refresh timestamp below
            each dashboard to see what the snapshot contains.
          </p>
        </section>

        <section className="card p-4 sm:p-5">
          <h2 className="text-sm font-semibold tracking-tight mb-2">Scope</h2>
          <p className="text-sm text-muted leading-relaxed">
            The regional CPI view covers the 18 administrative regions published by the PSA.
            The country comparison covers the Philippines against four ASEAN and regional peers:
            Indonesia, Thailand, Vietnam, and South Korea. The personal inflation calculator uses
            the PSA&apos;s 2018-base expenditure weights; Negros Island Region (created 2024) has no
            2018-base weights and is excluded there.
          </p>
        </section>

        <section id="glossary" className="card scroll-mt-20 p-4 sm:p-5">
          <h2 className="text-sm font-semibold tracking-tight mb-3">Glossary</h2>
          <dl className="grid gap-3 text-sm">
            {[
              ["CPI", "Consumer Price Index: a measure of changes in the prices of goods and services consumed by households."],
              ["Inflation", "The rate at which the general price level changes over time, commonly represented using CPI growth."],
              ["CPI index", "An index showing the price level relative to a base period. An index of 136.4 means prices are 36.4 points above the base period - not that every product changed by exactly that amount."],
              ["YoY", "Year-over-year: a comparison with the same period one year earlier."],
              ["MoM", "Month-over-month: a comparison with the immediately previous month."],
              ["Base year", "The reference period assigned an index value of 100 (2018 for Philippine CPI)."],
              ["GDP", "Gross domestic product: the total value of goods and services produced within an economy during a given period."],
              ["GDP growth", "The percentage change in GDP over a specified period."],
              ["GDP per person", "GDP divided by population. It measures economic output per person, not individual income."],
              ["Unemployment rate", "The percentage of the labor force that is unemployed and actively seeking work."],
            ].map(([term, definition]) => (
              <div key={term} className="grid gap-1 md:grid-cols-[10rem_1fr] border-b border-ink/10 pb-3 last:border-0 last:pb-0">
                <dt className="font-semibold text-ink">{term}</dt>
                <dd className="text-muted leading-relaxed">{definition}</dd>
              </div>
            ))}
          </dl>
        </section>


      </div>
    </main>
  );
}
