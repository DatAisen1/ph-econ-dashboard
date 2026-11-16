"use client";

import { useRef, useState, type RefObject } from "react";
import { downloadChartAsPng } from "@/lib/chartExport";

// Consolidates the duplicated PNG-export pattern that existed in every
// chart component: container ref + isExporting flag + handler. The old
// version used try/finally with NO catch - an export failure was an
// unhandled rejection with zero user feedback. This adds catch + an
// inline error message the component renders next to the button.
export function usePngExport(filename: string): {
  containerRef: RefObject<HTMLDivElement | null>;
  isExporting: boolean;
  exportError: string | null;
  handlePngExport: () => Promise<void>;
} {
  const containerRef = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  async function handlePngExport() {
    if (!containerRef.current || pending.current) return;
    pending.current = true;
    setIsExporting(true);
    setExportError(null);
    try {
      await downloadChartAsPng(containerRef.current, filename);
    } catch {
      setExportError("Export failed, try again");
    } finally {
      pending.current = false;
      setIsExporting(false);
    }
  }

  return { containerRef, isExporting, exportError, handlePngExport };
}
