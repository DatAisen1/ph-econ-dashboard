"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";

const NAV_LINKS = [
  { href: "/dashboard", label: "CPI" },
  { href: "/compare", label: "Compare" },
  { href: "/calculator", label: "Calculator" },
  { href: "/about", label: "About" },
];

export default function SiteHeader() {
  const pathname = usePathname();
  const landing = pathname === "/";
  return (
    <header className={landing ? "landing-header" : "sticky top-0 z-50 border-b border-ink/10 bg-surface/85 backdrop-blur"}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <div className={landing ? "landing-nav" : "mx-auto grid max-w-7xl grid-cols-[1fr_auto] items-center gap-x-4 px-4 py-1 sm:flex sm:min-h-16 sm:justify-between sm:px-6"}>
        <Link href="/" className="inline-flex min-h-[44px] items-center gap-2 text-ink" aria-label="Tanaw home">
          <svg width="24" height="24" viewBox="0 0 18 18" aria-hidden className="shrink-0">
            <path
              d="M1.5 5.5v-4h4M12.5 1.5h4v4M16.5 12.5v4h-4M5.5 16.5h-4v-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <circle cx="9" cy="9" r="1.7" fill="var(--hero-accent)" />
          </svg>
          <span className="text-[23px] font-semibold lowercase tracking-[-0.06em]">tanaw</span>
        </Link>
        <nav aria-label="Main navigation" className={landing ? "landing-nav-links" : "order-3 col-span-2 flex min-w-0 items-center justify-between gap-1 sm:order-none sm:ml-auto sm:justify-start"}>
          {landing ? <>
            <a href="#overview">About</a>
            <a href="#tools">Explore tools</a>
            <a href="#methodology">Methodology</a>
          </> : NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg px-2.5 text-sm text-muted transition-colors hover:bg-ink/5 hover:text-ink aria-[current=page]:bg-action/15 aria-[current=page]:font-semibold aria-[current=page]:text-action-text"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        {landing ? <Link href="/dashboard" className="landing-nav-cta">Dashboard <span aria-hidden="true">↗</span></Link> :
          <div className="order-2 sm:order-none"><ThemeToggle /></div>}
      </div>
    </header>
  );
}
