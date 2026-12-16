export type RankedBar = { key: string; name: string; value: number };

/**
 * A horizontal bar per item, with its count at the end. The bars never shrink and share what the name and the count leave
 * of the row, so their lengths stay in proportion at any width. An item at zero has no bar.
 */
export function RankedBars({ items, format, nameWidth, label }: { items: RankedBar[]; format: (n: number) => string; nameWidth: string; label?: string }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul aria-label={label} className="mt-3 max-w-2xl space-y-1">
      {items.map((i) => (
        <li key={i.key} className="flex items-center gap-3 text-sm">
          <span className={`${nameWidth} shrink-0 font-medium`}>{i.name}</span>
          <span className="flex min-w-0 flex-1 items-center gap-3">
            {i.value > 0 && (
              <span
                aria-hidden
                data-bar
                className="h-3 min-w-0.5 shrink-0 rounded-r-sm bg-sky-600 dark:bg-sky-400"
                style={{ width: `calc((100% - 5.5rem) * ${i.value / max})` }}
              />
            )}
            <span className="tabular-nums text-slate-600 dark:text-slate-400">{format(i.value)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
