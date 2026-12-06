import { formatKey, type Notation, type ResolvedSong, semitone } from "@takt/format";
import type { Translate } from "../i18n/index.ts";
import type { Facet, FacetOption } from "./facets.ts";

/** One song of the library list. */
export interface SongRow {
  id: string;
  song: ResolvedSong;
  warnings: number;
  /** Milliseconds since the epoch. */
  updatedAt: number;
  /** How many setlists on this device play the song. */
  setlists: number;
}

export const SONG_SORTS = ["title", "edited", "key", "tempo"] as const;
export type SongSort = (typeof SONG_SORTS)[number];

export function readSongSort(value: unknown): SongSort {
  return SONG_SORTS.includes(value as SongSort) ? (value as SongSort) : "title";
}

const titleOf = (row: SongRow) => row.song.title ?? row.id;

/** Position of a key in the list: C, C#, … B, major before minor; songs without a key last. */
function keyRank(row: SongRow): number {
  const key = row.song.key;
  return key ? semitone(key.tonic) * 2 + (key.minor ? 1 : 0) : Number.POSITIVE_INFINITY;
}

/**
 * The list in the chosen order. Title is alphabetical in the interface language; the other
 * orders fall back to the title for equal values.
 */
export function sortSongs(rows: readonly SongRow[], sort: SongSort, collator: Intl.Collator) {
  const byTitle = (a: SongRow, b: SongRow) => collator.compare(titleOf(a), titleOf(b));
  const compare: Record<SongSort, (a: SongRow, b: SongRow) => number> = {
    title: byTitle,
    edited: (a, b) => b.updatedAt - a.updatedAt || byTitle(a, b),
    key: (a, b) => keyRank(a) - keyRank(b) || byTitle(a, b),
    tempo: (a, b) =>
      (a.song.tempo ?? Number.POSITIVE_INFINITY) - (b.song.tempo ?? Number.POSITIVE_INFINITY) ||
      byTitle(a, b),
  };
  return [...rows].sort(compare[sort]);
}

export type TempoBand = "slow" | "medium" | "fast";

/** Slow up to 80 BPM, medium 81–110, fast above. */
export function tempoBand(tempo: number | null): TempoBand | null {
  if (tempo === null) return null;
  return tempo <= 80 ? "slow" : tempo <= 110 ? "medium" : "fast";
}

const BANDS: TempoBand[] = ["slow", "medium", "fast"];
const FLAGS = ["versions", "warnings", "noSetlist"] as const;

const byPosition =
  (values: readonly string[]) =>
  (a: FacetOption, b: FacetOption): number =>
    values.indexOf(a.value) - values.indexOf(b.value);

/** What the songs can be filtered by. A new trait (tags, say) is one more entry here. */
export function songFacets(t: Translate, notation: Notation): Facet<SongRow>[] {
  return [
    {
      id: "key",
      title: t("filter.key"),
      match: "any",
      options: ({ song }) =>
        song.key
          ? [
              {
                value: `${semitone(song.key.tonic)}${song.key.minor ? "m" : ""}`,
                label: formatKey(song.key, notation),
              },
            ]
          : [],
      order: (a, b) =>
        Number.parseInt(a.value, 10) * 2 +
        (a.value.endsWith("m") ? 1 : 0) -
        (Number.parseInt(b.value, 10) * 2 + (b.value.endsWith("m") ? 1 : 0)),
    },
    {
      id: "time",
      title: t("filter.time"),
      match: "any",
      options: ({ song }) => {
        const value = `${song.time.beats}/${song.time.unit}`;
        return [{ value, label: value }];
      },
      order: (a, b) => a.value.localeCompare(b.value, "en", { numeric: true }),
    },
    {
      id: "tempo",
      title: t("filter.tempo"),
      match: "any",
      options: ({ song }) => {
        const band = tempoBand(song.tempo);
        return band ? [{ value: band, label: t(`filter.tempo.${band}`) }] : [];
      },
      order: byPosition(BANDS),
    },
    {
      id: "artist",
      title: t("filter.artist"),
      match: "any",
      options: ({ song }) => {
        const artist = song.artist?.trim();
        return artist ? [{ value: artist.toLocaleLowerCase(), label: artist }] : [];
      },
    },
    {
      id: "only",
      title: t("filter.only"),
      match: "all",
      always: true,
      options: (row) =>
        FLAGS.filter(
          (flag) =>
            (flag === "versions" && row.song.forms.length > 0) ||
            (flag === "warnings" && row.warnings > 0) ||
            (flag === "noSetlist" && row.setlists === 0),
        ).map((flag) => ({ value: flag, label: t(`filter.only.${flag}`) })),
      order: byPosition(FLAGS),
    },
  ];
}
