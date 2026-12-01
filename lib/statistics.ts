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
