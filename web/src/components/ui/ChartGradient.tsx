// Soft vertical gradient fill for the main chart series, fading to
// transparent at the bottom. Lives in a component because JSX can't
// live in lib/chartStyles.ts.
export default function ChartGradient({ id, color }: { id: string; color: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={color} stopOpacity={0.25} />
        <stop offset="100%" stopColor={color} stopOpacity={0} />
      </linearGradient>
    </defs>
  );
}
