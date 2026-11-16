"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

export default function ChartMenu({ label = "Chart actions", items, busy = false }: {
  label?: string;
  busy?: boolean;
  items: { label: string; onSelect: () => void | Promise<void>; disabled?: boolean }[];
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const focusLast = useRef(false);

  useLayoutEffect(() => {
    if (!open || !menu.current) return;
    const rect = menu.current.getBoundingClientRect();
    const shift = rect.left < 8 ? 8 - rect.left : rect.right > window.innerWidth - 8 ? window.innerWidth - 8 - rect.right : 0;
    menu.current.style.transform = `translateX(${shift}px)`;
    const enabled = menu.current.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
    (enabled[focusLast.current ? enabled.length - 1 : 0] ?? menu.current).focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function close() { setOpen(false); trigger.current?.focus(); }

  return (
    <div ref={root} className="relative inline-flex shrink-0" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button ref={trigger} type="button" aria-label={label} title={label}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} aria-busy={busy}
        onClick={() => { focusLast.current = false; setOpen((value) => !value); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault(); focusLast.current = event.key === "ArrowUp"; setOpen(true);
          }
        }}
        className="inline-flex h-[44px] w-[44px] items-center justify-center rounded-full text-lg tracking-widest text-muted transition-colors hover:bg-ink/5 hover:text-ink pointer-fine:h-9 pointer-fine:w-9">
        <span aria-hidden>{busy ? <span className="chart-export-spinner" /> : "⋯"}</span>
      </button>
      <span className="sr-only" role="status">{busy ? "Preparing chart image" : ""}</span>
      {open && <div ref={menu} id={id} role="menu" tabIndex={-1} aria-label={label}
        className="card absolute right-0 top-full z-20 mt-1 min-w-44 max-w-[calc(100vw-16px)] p-1 shadow-lg"
        onKeyDown={(event) => {
          if (event.key === "Escape") { event.preventDefault(); close(); return; }
          if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
          event.preventDefault();
          const enabled = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
          const index = enabled.findIndex((item) => item === document.activeElement);
          const next = event.key === "Home" ? 0 : event.key === "End" ? enabled.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + enabled.length) % enabled.length;
          enabled[next]?.focus();
        }}>
        {items.map((item) => <button key={item.label} type="button" role="menuitem" tabIndex={-1}
          disabled={item.disabled} title={item.disabled ? "Unavailable while exporting or when no data is selected" : undefined}
          onClick={() => { close(); void item.onSelect(); }}
          className="flex min-h-[44px] w-full items-center rounded-lg px-3 text-left text-sm text-ink transition-colors hover:bg-ink/5 disabled:opacity-50 pointer-fine:min-h-9">
          {item.label}
        </button>)}
      </div>}
    </div>
  );
}
