"use client";

import { useCallback, useSyncExternalStore } from "react";

function subscribe(notify: () => void) {
  window.addEventListener("popstate", notify);
  return () => window.removeEventListener("popstate", notify);
}
const snapshot = () => window.location.search;
const serverSnapshot = () => "";

/** Public, non-sensitive filters only. Household amounts stay in memory. */
export function useQueryState() {
  const query = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  const updateQuery = useCallback((changes: Record<string, string | null>) => {
    const url = new URL(window.location.href);
    for (const [name, value] of Object.entries(changes)) {
      if (value === null) url.searchParams.delete(name);
      else url.searchParams.set(name, value);
    }
    if (url.search === window.location.search) return;
    window.history.pushState(null, "", url.pathname + url.search + url.hash);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, []);
  return { query: new URLSearchParams(query), updateQuery };
}
