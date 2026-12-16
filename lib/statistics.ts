import type { Statistics, StatisticsVerse } from "./types";

/** Requests per year, summed from the months: [{ year: "2015", requests, reader }] in year order. */
export function yearlyTotals(monthly: Statistics["requests"]["monthly"]): { year: string; requests: number; reader: number }[] {
  const years = new Map<string, { year: string; requests: number; reader: number }>();
  for (const m of monthly) {
    const year = m.month.slice(0, 4);
    const y = years.get(year) ?? { year, requests: 0, reader: 0 };
    y.requests += m.requests;
    y.reader += m.reader;
    years.set(year, y);
  }
  return [...years.values()].sort((a, b) => a.year.localeCompare(b.year));
}

/**
 * The ticks of a chart's vertical scale, from 0 to the first one that covers the peak: at most five even steps of 1, 2
 * or 5 times a power of ten (0, 10,000, 20,000, …).
 */
export function axisTicks(peak: number): number[] {
  const top = Math.max(1, peak);
  let step = 1;
  for (let i = 0; Math.ceil(top / step) > 5; i++) step = [1, 2, 5][i % 3] * 10 ** Math.floor(i / 3);
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, i) => i * step);
}

/** Writes the ticks of a scale in the UI locale: in full below 10,000 ("2,000"), short when the scale reaches it ("20K"). */
export function axisFormat(locale: string, top: number): (value: number) => string {
  const format = new Intl.NumberFormat(locale, top < 10000 ? {} : { notation: "compact" });
  return (value) => format.format(value);
}

/** The plugins' proper names, by the endpoint's id. */
const PLUGINS: Record<string, string> = {
  wordpress: "WordPress",
  mediawiki: "MediaWiki",
  "google-docs": "Google Docs",
  libreoffice: "LibreOffice",
  openoffice: "OpenOffice",
  msword: "Microsoft Word",
  webword: "Microsoft Word (web)",
};

/** A plugin's name; the endpoint's id for a plugin this site does not know yet. */
export function pluginName(id: string): string {
  return PLUGINS[id] ?? id;
}

/** "John 3:16"; the book number when the endpoint gave no name for it. */
export function verseLabel(v: StatisticsVerse, names: ReadonlyMap<number, string>): string {
  return `${names.get(v.book) ?? `#${v.book}`} ${v.chapter}:${v.verse}`;
}

/** The years that have rankings, newest first. */
export function rankedYears(byYear: Statistics["verses"]["byYear"]): string[] {
  return Object.keys(byYear).filter((y) => byYear[y].length > 0).sort((a, b) => b.localeCompare(a));
}

/** The names of a country's code in the UI locale ("US" → "United States"); the code itself when unknown. */
export function countryName(code: string, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: "region", fallback: "code" }).of(code) ?? code;
  } catch {
    return code;
  }
}
