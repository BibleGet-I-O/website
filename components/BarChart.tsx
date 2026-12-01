export type Bar = { label: string; value: number; secondary?: number };

/**
 * A stacked bar chart in plain SVG (no script): each bar is `value`, with `secondary` stacked above it. The
 * title of every bar names it on hover; `label` describes the whole chart for screen readers, and the page lists the
 * figures in a table.
 */
export function BarChart({ bars, label, format }: { bars: Bar[]; label: string; format: (n: number) => string }) {
  const height = 100;
  const max = Math.max(1, ...bars.map((b) => b.value + (b.secondary ?? 0)));
  const step = 100 / Math.max(1, bars.length);
  return (
    <svg role="img" aria-label={label} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="h-44 w-full">
      {bars.map((b, i) => {
        const h = (b.value / max) * height;
        const s = ((b.secondary ?? 0) / max) * height;
        const x = i * step + step * 0.12;
        const width = step * 0.76;
        return (
          <g key={b.label}>
            <title>{`${b.label}: ${format(b.value)}${b.secondary ? ` + ${format(b.secondary)}` : ""}`}</title>
            <rect x={x} y={height - h} width={width} height={h} className="fill-sky-600 dark:fill-sky-400" />
            {s > 0 && <rect x={x} y={height - h - s} width={width} height={s} className="fill-amber-500 dark:fill-amber-400" />}
          </g>
        );
      })}
    </svg>
  );
}
