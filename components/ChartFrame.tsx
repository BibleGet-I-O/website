/**
 * What a chart's marks stand on: the vertical scale with a hairline at each tick, and the first and last label of the
 * horizontal axis. The scale is hidden from screen readers: the chart's own label names its peak, and the page lists the
 * figures in a table. `children` is the plot, an element that fills the frame and draws the last tick at its top.
 */
export function ChartFrame({
  ticks,
  format,
  from,
  to,
  className,
  children,
}: {
  ticks: number[];
  format: (n: number) => string;
  from: string;
  to: string;
  /** The plot's height. */
  className: string;
  children: React.ReactNode;
}) {
  const top = ticks[ticks.length - 1];
  const labels = ticks.map(format);
  const widest = labels.reduce((a, b) => (b.length > a.length ? b : a), "");
  return (
    <div className="grid grid-cols-[auto_1fr] gap-x-2 pt-2 text-xs text-slate-600 dark:text-slate-400">
      <div aria-hidden data-scale className="relative text-right tabular-nums">
        <span className="invisible">{widest}</span>
        {ticks.map((tick, i) => (
          <span key={tick} data-tick className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${(tick / top) * 100}%` }}>
            {labels[i]}
          </span>
        ))}
      </div>
      <div className={`relative ${className}`}>
        {ticks.map((tick) => (
          <div
            key={tick}
            aria-hidden
            className={`absolute inset-x-0 border-t ${tick === 0 ? "border-slate-400 dark:border-slate-500" : "border-slate-200 dark:border-slate-800"}`}
            style={{ bottom: `${(tick / top) * 100}%` }}
          />
        ))}
        <div className="absolute inset-0">{children}</div>
      </div>
      <div className="col-start-2 mt-1 flex justify-between">
        <span>{from}</span>
        <span>{to}</span>
      </div>
    </div>
  );
}
