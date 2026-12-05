import type { VerseRow } from "./types";
import { PROLOGUE } from "@/lib/chapters";

/** The chapter a row is printed in: its own unless the edition prints it under another one. */
const printedIn = (r: VerseRow) => r.printedChapter ?? r.chapter;

/**
 * The rows printed in `chapter`, in printed order: the previous chapter's last verse when the edition prints
 * it at the start of this one (NABRE John 7:53 opens John 8), this chapter's own rows, then the next
 * chapter's first verse when it is printed at the end of this one (NABRE Wis 12:1 closes Wis 11).
 * Rows of `current` printed in another chapter are dropped: they appear on that chapter's page.
 */
export function placeAsPrinted(prevLast: VerseRow[], current: VerseRow[], nextFirst: VerseRow[], chapter: number): VerseRow[] {
  return [...prevLast, ...current, ...nextFirst].filter((r) => printedIn(r) === chapter);
}

/**
 * A capped chapter (a copyrighted edition's visitor page, cut at the API's 30 rows) as printed: the previous
 * chapter's last verse when the edition prints it at the start of this one, then this chapter's own rows, cut so
 * the page still shows as many rows as the API returned (NABRE John 7:53 opens John 8, then 8:1-29). The next
 * chapter's first verse never belongs here: the chapter does not reach its end.
 */
export function placeCapped(prevLast: VerseRow[], current: VerseRow[], chapter: number): VerseRow[] {
  return placeAsPrinted(prevLast, current, [], chapter).slice(0, current.length);
}

/**
 * The verse number to print: the edition's label, prefixed with the chapter when the verse belongs to another.
 * An empty label (the rest of a verse whose first words are printed in the chapter before) prints nothing.
 */
export function printedLabel(r: VerseRow, chapter: number): string {
  // Sirach's prologue (chapter 0) is one block: no edition prints a number on it.
  if (r.label === "" || r.chapter === PROLOGUE) return "";
  const label = r.label ?? `${r.verse}${r.segment ?? ""}`;
  return r.chapter !== chapter && !label.includes(":") ? `${r.chapter}:${label}` : label;
}

/**
 * The id a verse carries on a chapter page (`v3.16`, `v1.1a`), so a search result can link to it
 * (`…/john/3#v3.16`). The chapter is part of it: a page also prints a neighbour chapter's verse.
 */
export function verseAnchor(r: { chapter: number; verse: number; segment?: string | null }): string {
  return `v${r.chapter}.${r.verse}${r.segment ?? ""}`;
}
