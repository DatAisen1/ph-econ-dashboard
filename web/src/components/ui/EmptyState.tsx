// Reusable empty state for "no data for this selection" - e.g. a
// region+category combination where every value is null. Flat section,
// hairline borders, left-aligned - same visual language as the rest.

import type { ReactNode } from "react";

export default function EmptyState({
  title = "No data available",
  message,
  action,
}: {
  title?: string;
  message?: string;
  action?: ReactNode;
}) {
  return (
    <div className="border-y border-ink/10 py-10">
      <p className="text-lg font-semibold tracking-tight text-ink">{title}</p>
      {message && <p className="text-sm text-muted mt-2 max-w-md">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
