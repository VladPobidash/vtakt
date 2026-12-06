import type { Translate } from "../i18n/index.ts";
import type { Facet, FacetOption } from "./facets.ts";

/** One setlist of the library list. */
export interface SetlistRow {
  id: string;
  title: string;
  /** ISO date (`2026-12-12`) or null. */
  date: string | null;
  /** Its songs in order: id and the title to show (the id when the song is not on the device). */
  songs: { id: string; title: string }[];
  /** Milliseconds since the epoch. */
  updatedAt: number;
}

export const SETLIST_SORTS = ["newest", "oldest", "title", "edited"] as const;
export type SetlistSort = (typeof SETLIST_SORTS)[number];

export function readSetlistSort(value: unknown): SetlistSort {
  return SETLIST_SORTS.includes(value as SetlistSort) ? (value as SetlistSort) : "newest";
}

/** By date, newest or oldest first; setlists without a date come last either way. */
export function sortSetlists(
  rows: readonly SetlistRow[],
  sort: SetlistSort,
  collator: Intl.Collator,
): SetlistRow[] {
  const byTitle = (a: SetlistRow, b: SetlistRow) => collator.compare(a.title, b.title);
  const byDate = (direction: 1 | -1) => (a: SetlistRow, b: SetlistRow) => {
    if (a.date === b.date) return byTitle(a, b);
    if (a.date === null) return 1;
    if (b.date === null) return -1;
    return direction * a.date.localeCompare(b.date);
  };
  const compare: Record<SetlistSort, (a: SetlistRow, b: SetlistRow) => number> = {
    newest: byDate(-1),
    oldest: byDate(1),
    title: byTitle,
    edited: (a, b) => b.updatedAt - a.updatedAt || byTitle(a, b),
  };
  return [...rows].sort(compare[sort]);
}

/** A setlist is found by its title or by the title of any of its songs. */
export function matchesSetlist(row: SetlistRow, needle: string): boolean {
  if (!needle) return true;
  return [row.title, ...row.songs.map((song) => song.title)].some((text) =>
    text.toLocaleLowerCase().includes(needle),
  );
}

/** Today as an ISO date in the device's time zone. */
export function isoToday(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const WHEN = ["upcoming", "past", "undated"] as const;

/** What the setlists can be filtered by. */
export function setlistFacets(t: Translate, today: string): Facet<SetlistRow>[] {
  return [
    {
      id: "when",
      title: t("filter.when"),
      match: "any",
      options: ({ date }) => {
        const when = date === null ? "undated" : date >= today ? "upcoming" : "past";
        return [{ value: when, label: t(`filter.when.${when}`) }];
      },
      order: (a: FacetOption, b: FacetOption) =>
        WHEN.indexOf(a.value as (typeof WHEN)[number]) -
        WHEN.indexOf(b.value as (typeof WHEN)[number]),
    },
    {
      id: "song",
      title: t("filter.song"),
      match: "any",
      options: ({ songs }) => {
        const seen = new Map<string, FacetOption>();
        for (const song of songs) seen.set(song.id, { value: song.id, label: song.title });
        return [...seen.values()];
      },
    },
  ];
}
