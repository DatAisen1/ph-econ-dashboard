"use client";

import { useSyncExternalStore } from "react";

// Hydration-safe media query hook. getServerSnapshot returns false so
// server and first client render agree (no mismatch warning); the real
// value is read on subscribe after hydration.
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (callback) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

// Shared breakpoint matching Tailwind's "sm" (640px). Used where a
// component needs JS-level responsiveness Recharts can't express in CSS.
export function useIsSmallScreen(): boolean {
  return useMediaQuery("(max-width: 639.98px)");
}

// Recharts animations are JS-driven, so CSS `prefers-reduced-motion`
// doesn't cover them - charts pass the result to isAnimationActive.
export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)");
}
