function formatTimestamp(isoTimestamp: string): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date) + " UTC";
}

export default function DataProvenance({
  source,
  sourceUrl,
  dataset,
  frequency,
  basePeriod,
  latestObservation,
  refreshedAt,
}: {
  source: string;
  sourceUrl: string;
  dataset: string;
  frequency: string;
  basePeriod?: string;
  latestObservation: string;
  refreshedAt: string;
}) {
  return (
    <section aria-labelledby="data-provenance" className="card mt-4 p-4 sm:p-5">
      <h2 id="data-provenance" className="mb-3 text-sm font-semibold tracking-tight">Source and data freshness</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
        <div>
          <p className="caption font-normal">Data source</p>
          <a href={sourceUrl} target="_blank" rel="noreferrer" className="text-accent underline mt-1 inline-flex min-h-[44px] items-center">{source}</a>
        </div>
        <div>
          <p className="caption font-normal">Dataset</p>
          <p className="mt-1">{dataset}</p>
        </div>
        <div>
          <p className="caption font-normal">Frequency</p>
          <p className="mt-1">{frequency}</p>
        </div>
        {basePeriod && <div>
          <p className="caption font-normal">Base period</p>
          <p className="mt-1">{basePeriod}</p>
        </div>}
        <div>
          <p className="caption font-normal">Latest observation</p>
          <p className="mt-1">{latestObservation}</p>
        </div>
        <div>
          <p className="caption font-normal">Snapshot refreshed</p>
          <p className="mt-1">{formatTimestamp(refreshedAt)}</p>
        </div>
      </div>
    </section>
  );
}
