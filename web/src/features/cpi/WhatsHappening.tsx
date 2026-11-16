import Link from "next/link";
import type { DashboardHeadline } from "@/lib/plainLanguage";

// Full-width strip directly under the masthead: the one thing a
// visitor should read before any number. `headline` is generated from
// the data by lib/plainLanguage.ts, so it stays correct on every
// refresh without anyone editing copy.
export default function WhatsHappening({ headline }: { headline: DashboardHeadline }) {
  return (
    <section aria-label="What the data means in plain terms" className="briefing-note mb-5 p-4 sm:p-5">
      <p className="eyebrow">In plain terms</p>
      <p className="mt-1.5 text-lg font-medium leading-snug tracking-tight sm:text-xl">
        {headline.lead}
      </p>
      {headline.detail && (
        <p className="mt-1 text-sm leading-relaxed text-muted">{headline.detail}</p>
      )}
      <p className="mt-3">
        <Link
          href="/calculator"
          className="text-[13px] font-medium text-accent underline-offset-2 hover:underline"
        >
          See what this means for your budget &rarr;
        </Link>
      </p>
    </section>
  );
}
