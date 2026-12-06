import { parse, resolveSong } from "@takt/format";
import { describe, expect, it } from "vitest";
import { filterRows } from "./facets.ts";
import {
  isoToday,
  matchesSetlist,
  readSetlistSort,
  type SetlistRow,
  setlistFacets,
  sortSetlists,
} from "./setlists.ts";
import { readSongSort, type SongRow, songFacets, sortSongs, tempoBand } from "./songs.ts";

const t = ((key: string) => key) as Parameters<typeof songFacets>[0];
const collator = new Intl.Collator("uk");

function song(id: string, header: string, extra: Partial<SongRow> = {}): SongRow {
  const { doc } = parse(`# ${id}\n${header}\n\n## Verse\n| A |\n`, { defaultNotation: "B" });
  return { id, song: resolveSong(doc), warnings: 0, updatedAt: 0, setlists: 1, ...extra };
}

describe("songs", () => {
  const rows = [
    song("Завжди", "key: C#\ntempo: 73\ntime: 3/4", { updatedAt: 3 }),
    song("Silent Night", "key: Bb\ntempo: 44\ntime: 6/8", { updatedAt: 1, setlists: 0 }),
    song("Боже", "key: D\ntempo: 72", { updatedAt: 2, warnings: 1 }),
    song("Достойний", "key: D\ntempo: 135"),
  ];
  const titles = (list: SongRow[]) => list.map((row) => row.id);

  it("sorts by title in the interface language by default", () => {
    expect(readSongSort(undefined)).toBe("title");
    expect(readSongSort("nonsense")).toBe("title");
    expect(titles(sortSongs(rows, "title", collator))).toEqual([
      "Боже",
      "Достойний",
      "Завжди",
      "Silent Night",
    ]);
  });

  it("sorts by last change, key and tempo, then by title", () => {
    expect(titles(sortSongs(rows, "edited", collator))).toEqual([
      "Завжди",
      "Боже",
      "Silent Night",
      "Достойний",
    ]);
    expect(titles(sortSongs(rows, "key", collator))).toEqual([
      "Завжди",
      "Боже",
      "Достойний",
      "Silent Night",
    ]);
    expect(titles(sortSongs(rows, "tempo", collator))).toEqual([
      "Silent Night",
      "Боже",
      "Завжди",
      "Достойний",
    ]);
  });

  it("bands tempos", () => {
    expect([null, 44, 80, 81, 110, 111].map(tempoBand)).toEqual([
      null,
      "slow",
      "slow",
      "medium",
      "medium",
      "fast",
    ]);
  });

  it("filters by key, time, tempo and traits", () => {
    const facets = songFacets(t, "B");
    expect(titles(filterRows(rows, facets, { key: ["2"] }))).toEqual(["Боже", "Достойний"]);
    expect(titles(filterRows(rows, facets, { time: ["6/8", "3/4"] }))).toEqual([
      "Завжди",
      "Silent Night",
    ]);
    expect(titles(filterRows(rows, facets, { tempo: ["fast"] }))).toEqual(["Достойний"]);
    expect(titles(filterRows(rows, facets, { only: ["warnings"] }))).toEqual(["Боже"]);
    expect(titles(filterRows(rows, facets, { only: ["noSetlist"] }))).toEqual(["Silent Night"]);
    expect(titles(filterRows(rows, facets, { key: ["2"], tempo: ["slow"] }))).toEqual(["Боже"]);
  });
});

describe("setlists", () => {
  const row = (id: string, date: string | null, songs: string[], updatedAt = 0): SetlistRow => ({
    id,
    title: id,
    date,
    songs: songs.map((title) => ({ id: title.toLowerCase(), title })),
    updatedAt,
  });
  const rows = [
    row("Worship 12.12", "2026-12-12", ["Вдячність", "Завжди"]),
    row("Service 29.11", "2026-11-29", ["Завжди"], 5),
    row("Ideas", null, ["Маранафа"]),
    row("Christmas", "2026-12-24", []),
  ];
  const ids = (list: SetlistRow[]) => list.map((r) => r.id);

  it("sorts newest first by default, undated last", () => {
    expect(readSetlistSort(undefined)).toBe("newest");
    expect(ids(sortSetlists(rows, "newest", collator))).toEqual([
      "Christmas",
      "Worship 12.12",
      "Service 29.11",
      "Ideas",
    ]);
    expect(ids(sortSetlists(rows, "oldest", collator))).toEqual([
      "Service 29.11",
      "Worship 12.12",
      "Christmas",
      "Ideas",
    ]);
    expect(ids(sortSetlists(rows, "edited", collator))[0]).toBe("Service 29.11");
  });

  it("is found by its title or a song in it", () => {
    expect(ids(rows.filter((r) => matchesSetlist(r, "worship")))).toEqual(["Worship 12.12"]);
    expect(ids(rows.filter((r) => matchesSetlist(r, "завжди")))).toEqual([
      "Worship 12.12",
      "Service 29.11",
    ]);
  });

  it("filters upcoming, past and by song", () => {
    const facets = setlistFacets(t, "2026-12-06");
    expect(ids(filterRows(rows, facets, { when: ["upcoming"] }))).toEqual([
      "Worship 12.12",
      "Christmas",
    ]);
    expect(ids(filterRows(rows, facets, { when: ["past", "undated"] }))).toEqual([
      "Service 29.11",
      "Ideas",
    ]);
    expect(ids(filterRows(rows, facets, { song: ["вдячність"] }))).toEqual(["Worship 12.12"]);
  });

  it("knows today in the device's time zone", () => {
    expect(isoToday(new Date(2026, 11, 6, 23, 59))).toBe("2026-12-06");
  });
});
