import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import "./globals.css";

// Geist variable for all UI text and numbers (numbers use tabular
// figures via the .tnum utility, not a monospace font). Geist Mono
// stays only for raw technical values like the "last refreshed"
// timestamp.
const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400"],
});

// Datatype is NOT a text font - it's an OpenType ligature font that
// renders "{l:1,2,3}" as an inline sparkline. Self-hosted via
// next/font/local (the Google Fonts listing is too new for
// next/font/google's bundled whitelist). Used only on .charttype
// elements for KPI sparklines; never for prose.
const datatype = localFont({
  src: "./fonts/Datatype.woff2",
  variable: "--font-datatype",
  weight: "100 900",
  style: "normal",
  display: "swap",
});

export const metadata: Metadata = {
  // Public site URL for resolving relative OG/Twitter card URLs. Set
  // NEXT_PUBLIC_SITE_URL in production (see .env.example); localhost is
  // the dev default and produces locally-resolvable tags.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: "Tanaw",
    template: "%s · Tanaw",
  },
  description: "A clearer view of the Philippine economy - consumer prices, regional comparison, and what the numbers mean for your household.",
  openGraph: {
    type: "website",
    siteName: "Tanaw",
    title: "Tanaw",
    description: "A clearer view of the Philippine economy - consumer prices, regional comparison, and what the numbers mean for your household.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Tanaw",
    description: "A clearer view of the Philippine economy - consumer prices, regional comparison, and what the numbers mean for your household.",
  },
};

// Reads the stored theme choice before first paint so a dark-mode user
// never sees a light flash. Mirrors ThemeToggle/useThemePreference.
const themeInit = `(function(){try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t}}catch(e){}})()`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
      </head>
      <body className={`${geist.variable} ${geistMono.variable} ${datatype.variable} antialiased`}>
        <SiteHeader />
        {children}
        <SiteFooter />
      </body>
    </html>
  );
}
