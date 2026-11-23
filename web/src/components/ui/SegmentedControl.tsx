"use client";

import { useRef } from "react";

// iOS-style segmented control: one pill track, sliding highlight on the
// active option (200ms ease). Roving focus with arrow keys, following
// radiogroup semantics (single selection, always exactly one value).
export default function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === value));

  function handleKeyDown(event: React.KeyboardEvent) {
    const count = options.length;
    let next: number | null = null;
    if (event.key === "ArrowRight") next = (activeIndex + 1) % count;
    else if (event.key === "ArrowLeft") next = (activeIndex - 1 + count) % count;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = count - 1;
    if (next === null) return;
    event.preventDefault();
    onChange(options[next].value);
    refs.current[next]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className="relative inline-flex rounded-full bg-raised p-1"
    >
      {/* Sliding highlight behind the active option */}
      <span
        aria-hidden
        className="absolute inset-y-1 rounded-full bg-action shadow-sm transition-[left] duration-200 ease"
        style={{
          left: `calc(${(activeIndex / options.length) * 100}% + 4px)`,
          width: `calc(${100 / options.length}% - 4px)`,
        }}
      />
      {options.map((option, index) => (
        <button
          key={option.value}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          tabIndex={option.value === value ? 0 : -1}
          onClick={() => onChange(option.value)}
          onKeyDown={handleKeyDown}
          className={`relative z-10 inline-flex min-h-[44px] flex-1 items-center justify-center rounded-full px-3 text-[13px] transition-colors duration-200 pointer-fine:min-h-[32px] ${
            option.value === value ? "font-semibold text-action-ink" : "text-muted hover:text-ink"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
