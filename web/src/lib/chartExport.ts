
export function downloadCsv(filename: string, rows: Record<string, unknown>[]) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(","),
    ...rows.map((row) =>
      headers
        .map((h) => {
          const v = row[h];
          return v === null || v === undefined ? "" : String(v);
        })
        .join(",")
    ),
  ];
  const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, filename);
}

export async function downloadChartAsPng(node: HTMLElement, filename: string) {
  const { toPng } = await import("html-to-image");
  // Charts now live on panel cards - export with the panel background
  // so the PNG matches what the user sees, in either theme.
  const backgroundColor =
    getComputedStyle(document.documentElement).getPropertyValue("--color-panel").trim() ||
    "#FFFFFF";
  const dataUrl = await toPng(node, { backgroundColor, pixelRatio: 2 });
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  triggerDownload(blob, filename);
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}