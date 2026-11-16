// KPI card: muted label -> large value -> one compact line below, with
// an optional change pill. Color is semantic (red = inflation
// accelerating, green = easing) and always paired with an arrow or
// sign, so color is never the only signal.
export default function KpiCard({
  label,
  value,
  sub,
  delta,
  spark,
}: {
  label: string;
  value: string;
  sub: string;
  // Signed change in the units named by `unit` (e.g. "%", "pts").
  delta?: { value: number; unit: string; comparison: string } | null;
  // Datatype "{l:...}" expression - renders a tiny sparkline of the
  // same trend the delta pill summarizes. Decorative (aria-hidden).
  spark?: string | null;
}) {
  const direction = delta == null ? "flat" : delta.value > 0.001 ? "up" : delta.value < -0.001 ? "down" : "flat";
  const arrow = direction === "up" ? "\u25B2" : direction === "down" ? "\u25BC" : "\u2192";
  const colorClass =
    direction === "up" ? "bg-alert/12 text-alert" : direction === "down" ? "bg-green/12 text-green" : "bg-ink/8 text-muted";

  return (
    <div className="card kpi-card min-w-0">
      <p className="caption">{label}</p>
      <div className="mt-1.5 flex items-end justify-between gap-3">
        <p className="kpi-value tnum leading-none font-semibold tracking-[-0.03em]">{value}</p>
        {spark && (
          <span aria-hidden="true" className="kpi-spark charttype mb-1 shrink-0 text-[28px] leading-none text-muted">
            {spark}
          </span>
        )}
      </div>
      <p className="tnum mt-2 text-xs text-muted">{sub}</p>
      {delta && (
        <p className="mt-auto pt-3">
          <span className={`tnum inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium ${colorClass}`}>
            {arrow} {Math.abs(delta.value).toFixed(1)} {delta.unit} vs {delta.comparison}
          </span>
        </p>
      )}
    </div>
  );
}
