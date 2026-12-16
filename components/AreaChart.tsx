import { ChartFrame } from "@/components/ChartFrame";
import { axisFormat, axisTicks } from "@/lib/statistics";

export type Point = { label: string; value: number };

/** A filled line chart in plain SVG (no script), on a vertical scale, for the last days' requests per quarter hour. */
export function AreaChart({ points, label, locale }: { points: Point[]; label: string; locale: string }) {
  const height = 100;
  const ticks = axisTicks(Math.max(0, ...points.map((p) => p.value)));
  const max = ticks[ticks.length - 1];
  const last = Math.max(1, points.length - 1);
  const xy = points.map((p, i) => `${((i / last) * 100).toFixed(2)},${(height - (p.value / max) * height).toFixed(2)}`);
  return (
    <ChartFrame ticks={ticks} format={axisFormat(locale, max)} from={points[0]?.label ?? ""} to={points[points.length - 1]?.label ?? ""} className="h-32">
      <svg role="img" aria-label={label} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="size-full">
        {points.length > 0 && (
          <>
            <polygon points={`0,${height} ${xy.join(" ")} 100,${height}`} className="fill-sky-600/25 dark:fill-sky-400/25" />
            <polyline points={xy.join(" ")} fill="none" vectorEffect="non-scaling-stroke" strokeWidth="1.5" className="stroke-sky-600 dark:stroke-sky-400" />
          </>
        )}
      </svg>
    </ChartFrame>
  );
}
