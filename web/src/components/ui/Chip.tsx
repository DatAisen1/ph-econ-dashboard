"use client";

// Rounded pill toggle for picking series (categories, countries). The
// active pill carries the series color as border + tinted fill - the
// color itself communicates which line it controls, no extra dot.
export default function Chip({
  label,
  active,
  onClick,
  color,
  disabled = false,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  // Series color used for the active state. Colors that are too light
  // on the surface fall back to the muted style via `color: undefined`.
  color?: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      style={
        active && color
          ? {
              borderColor: color,
              background: `color-mix(in srgb, ${color} 16%, var(--surface))`,
              color: "var(--text)",
            }
          : undefined
      }
      className={`inline-flex min-h-[44px] items-center rounded-full border px-3.5 text-[13px] transition-colors duration-200 pointer-fine:min-h-[32px] ${
        active && !color ? "border-ink/40 text-ink" : ""
      } ${
        !active
          ? disabled
            ? "cursor-not-allowed border-ink/10 text-muted/50"
            : "border-ink/12 text-muted hover:border-ink/30 hover:text-ink"
          : ""
      }`}
    >
      {label}
    </button>
  );
}
