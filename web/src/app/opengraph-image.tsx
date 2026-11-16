import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import phDetailData from "../../public/data/ph_detail.json";

// Social share card in the dashboard's visual language: dark board,
// Geist Mono throughout, blue/amber accent pair. The CPI value is
// computed from ph_detail.json at build time, so the card refreshes
// whenever the daily export does - no manual image updates.
//
// satori (the OG renderer) cannot use next/font/google and does not
// support woff2, so the TTF is bundled in web/assets/fonts (OFL).

export const alt =
  "Tanaw - a clearer view of the Philippine economy";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const geistMono = await readFile(
  join(process.cwd(), "assets/fonts/GeistMono-Regular.ttf"),
);
const geistMonoMedium = await readFile(
  join(process.cwd(), "assets/fonts/GeistMono-Medium.ttf"),
);

function latestNational(): { date: string; value: number } | null {
  const rows = phDetailData as { date: string; PHILIPPINES?: number | null }[];
  for (let i = rows.length - 1; i >= 0; i--) {
    const v = rows[i].PHILIPPINES;
    if (typeof v === "number") return { date: rows[i].date, value: v };
  }
  return null;
}

export default async function Image() {
  const latest = latestNational();
  const caption = `National CPI index - ${latest?.date ?? "latest month"} - 2018 = 100`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#000000",
          padding: 64,
          fontFamily: "Geist Mono",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              marginBottom: 32,
            }}
          >
            <div style={{ fontSize: 24, letterSpacing: 2, color: "#98989d" }}>
              TANAW - PHILIPPINE ECONOMY
            </div>
          </div>
          <div
            style={{
              fontSize: 56,
              fontWeight: 500,
              lineHeight: 1.25,
              color: "#f5f5f7",
              maxWidth: 1020,
            }}
          >
            Consumer prices by region and category, plus a personal
            inflation calculator.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            borderTop: "2px solid rgba(255,255,255,0.08)",
            paddingTop: 32,
          }}
        >
          <div style={{ display: "flex", alignItems: "baseline" }}>
            <div style={{ fontSize: 96, fontWeight: 500, color: "#0a84ff" }}>
              {latest ? latest.value.toFixed(1) : "N/A"}
            </div>
            <div
              style={{
                fontSize: 24,
                color: "#98989d",
                marginLeft: 20,
                maxWidth: 420,
                lineHeight: 1.4,
              }}
            >
              {caption}
            </div>
          </div>
          <div style={{ fontSize: 26, color: "#ff9f0a" }}>
            PSA + World Bank data
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Geist Mono", data: geistMono, style: "normal", weight: 400 },
        { name: "Geist Mono", data: geistMonoMedium, style: "normal", weight: 500 },
      ],
    },
  );
}
