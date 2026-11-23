"use client";
import { useState } from "react";
import { shiftMonths } from "@/lib/periods";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip, ReferenceDot } from "recharts";
import { AXIS_TICK, GRID_STROKE, TOOLTIP_STYLE } from "@/lib/chartStyles";
import { formatDateLabel } from "@/lib/format";
import ChartMenu from "@/components/ui/ChartMenu";
import { downloadCsv } from "@/lib/chartExport";
import { usePngExport } from "@/lib/useChartExport";

export default function NationalBriefingChart({ series }: { series: { date: string; value: number | null }[] }) {
 const [showHistory, setShowHistory] = useState(false);
 const latest = series.findLast(row => row.value !== null);
 const visible = showHistory || !latest ? series : series.filter(row => row.date >= shiftMonths(latest.date, -11) && row.date <= latest.date);
 const previous = latest ? series.find(row => row.date === shiftMonths(latest.date, -1)) : undefined;
 const insight = latest?.value == null ? "There is not enough data for an annual comparison." : latest.value === 0 ? "Prices were unchanged from a year earlier." : `Prices were ${Math.abs(latest.value).toFixed(1)}% ${latest.value > 0 ? "higher" : "lower"} than a year earlier.`;
 const pace = latest?.value != null && previous?.value != null ? `The annual rate ${latest.value > previous.value ? "rose" : latest.value < previous.value ? "fell" : "was unchanged"} from ${previous.value.toFixed(1)}% in ${formatDateLabel(previous.date)}.${latest.value > 0 && latest.value < previous.value ? " Prices still rose over the year, just more slowly." : ""}` : null;
 const { containerRef, isExporting, exportError, handlePngExport } = usePngExport("national-inflation.png");
 const summary = latest ? `Philippines national year-over-year inflation: ${latest.value?.toFixed(1)}% in ${formatDateLabel(latest.date)}. Gaps indicate unavailable annual comparisons.` : "Annual comparison unavailable.";
 return <section className="card p-4 sm:p-6" aria-label="National inflation briefing">
 <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Are prices rising faster or slower?</h2><p className="caption mt-1">Philippines · Year-over-year change (%) · PSA CPI</p></div>
 <ChartMenu label="National inflation chart actions" busy={isExporting} items={[{label:"Download CSV",onSelect:()=>downloadCsv("national-inflation.csv",series)},{label:isExporting ? "Exporting..." : "Download PNG",onSelect:handlePngExport,disabled:isExporting}]} /></div>
 <p className="mt-4 text-xl font-semibold leading-snug">{insight}</p>
 {pace && <p className="mt-2 text-sm text-muted">{pace}</p>}
 <div className="mt-4 flex flex-wrap items-center justify-between gap-2"><span className="caption">{showHistory ? "Full available history" : "The latest 12 months"}</span><button className="button-neutral" aria-pressed={showHistory} onClick={() => setShowHistory(!showHistory)}>{showHistory ? "Show recent months" : "Show full history"}</button></div>{exportError && <p role="status">{exportError}</p>}
 <div ref={containerRef} className="h-64 sm:h-80" role="img" aria-label={summary}>
 {latest ? <ResponsiveContainer width="100%" height="100%"><LineChart data={visible} margin={{top:35,right:24,bottom:8,left:0}}>
 <CartesianGrid vertical={false} stroke={GRID_STROKE}/><XAxis dataKey="date" minTickGap={35} tickFormatter={value=>formatDateLabel(String(value))} tick={AXIS_TICK} axisLine={false} tickLine={false}/>
 <YAxis tick={AXIS_TICK} tickFormatter={value=>`${value}%`} width={42} axisLine={false} tickLine={false}/>
 <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={value=>formatDateLabel(String(value))} formatter={value=>typeof value === "number" ? `${value.toFixed(1)}%` : "Unavailable"}/>
 <Line dataKey="value" name="Philippines (national)" stroke="var(--blue)" strokeWidth={2.5} dot={false} connectNulls={false} isAnimationActive={false}/>
 <ReferenceDot x={latest.date} y={latest.value ?? 0} r={5} fill="var(--hero-accent)" stroke="var(--surface)" label={{value:`${latest.value?.toFixed(1)}% · ${formatDateLabel(latest.date)}`,position:"insideTopRight",offset:12,fill:"var(--text)",fontSize:12}}/>
 </LineChart></ResponsiveContainer> : <p className="py-16 text-muted">No comparable annual observations are available.</p>}
 </div><p className="mt-3 text-sm leading-relaxed text-muted"><strong className="text-ink">How to read this:</strong> Each point compares prices with the same month a year earlier. A higher line means faster price increases. A falling line above 0% means prices are still higher than a year earlier. Gaps mean no comparison is available.</p></section>;
}
