"use client";

// Route-level error boundary. If a segment throws during render, Next.js
// swaps in this fallback so the shell (header/nav) still works.
export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-24">
      <p className="caption mb-4 uppercase tracking-wide">Error</p>
      <h1 className="text-2xl font-semibold tracking-tight mb-4">
        Something went wrong
      </h1>
      <p className="text-muted max-w-md">
        This page failed to load. The data files may have been refreshed
        incorrectly — try again, and if it persists the maintainers should
        check the latest data export.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex min-h-[44px] items-center rounded-full border border-ink/15 px-4 text-sm hover:border-institutional"
      >
        Try again
      </button>
    </div>
  );
}
