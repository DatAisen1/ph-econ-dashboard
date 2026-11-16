import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-grid">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div><p className="text-xl font-semibold tracking-[-0.06em]">tanaw</p><p className="mt-1 text-xs text-muted">A clearer view of the Philippine economy.</p></div>
        <div className="text-xs text-muted"><p>Public data from PSA OpenSTAT and the World Bank.</p><Link href="/about" className="mt-1 inline-flex min-h-[44px] items-center text-accent underline underline-offset-4 hover:text-ink">Sources and methodology <span aria-hidden="true" className="ml-2">↗</span></Link></div>
      </div>
    </footer>
  );
}
