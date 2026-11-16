"use client";

import { useThemePreference, type ThemePreference } from "@/lib/useTheme";

// Cycles auto -> light -> dark. Icons are inline SVGs (no icon
// dependency): monitor for auto, sun for light, moon for dark. Mounted
// state mirrors localStorage, so the icon may legitimately differ from
// the first server render - the mounted flag keeps it deterministic.
const ORDER: ThemePreference[] = ["auto", "light", "dark"];

function ThemeIcon({ preference }: { preference: ThemePreference }) {
  const common = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (preference === "light") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
    );
  }
  if (preference === "dark") {
    return (
      <svg {...common}>
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </svg>
  );
}

export default function ThemeToggle() {
  const { preference, setPreference } = useThemePreference();

  return (
    <button
      type="button"
      onClick={() => setPreference(ORDER[(ORDER.indexOf(preference) + 1) % ORDER.length])}
      title={`Theme: ${preference} (click to change)`}
      aria-label={`Theme preference: ${preference}. Activate to change.`}
      className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg border border-ink/10 px-2.5 text-muted hover:text-ink hover:border-ink/25 transition-colors"
    >
      <ThemeIcon preference={preference} />
      <span className="hidden text-xs capitalize text-muted sm:inline">{preference}</span>
    </button>
  );
}
