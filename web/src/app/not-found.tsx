import Link from "next/link";

// 404 fallback for unknown routes, matching the site design language.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-24">
      <p className="caption mb-4 uppercase tracking-wide">404</p>
      <h1 className="text-2xl font-semibold tracking-tight mb-4">
        Page not found
      </h1>
      <p className="text-muted max-w-md">
        That page doesn&apos;t exist. The dashboard tracks Philippine CPI
        by region and commodity, plus a comparison with neighboring
        economies.
      </p>
      <Link
        href="/dashboard"
        className="mt-6 inline-flex min-h-[44px] items-center text-sm text-accent underline underline-offset-4"
      >
        Back to the dashboard
      </Link>
    </div>
  );
}
