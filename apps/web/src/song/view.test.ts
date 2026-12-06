import { type Chord, parse, parseChord, resolveSong } from "@takt/format";
import { describe, expect, test } from "vitest";
import {
  capoLabel,
  displayChord,
  foldRepeats,
  hasLineRepeats,
  keyLabel,
  songDisplay,
} from "./view.ts";

const song = (key: string, notation: "H" | "B" = "H") =>
  resolveSong(parse(`# T\nkey: ${key}\nnotation: ${notation}\n## A\n| D |\n`).doc);
const chord = (text: string, notation: "H" | "B" = "H"): Chord => {
  const parsed = parseChord(text, notation);
  if (!parsed) throw new Error(text);
  return parsed;
};
const flat = (c: { root: string; quality: string; bass: string | null } | null) =>
  c ? c.root + c.quality + (c.bass ? `/${c.bass}` : "") : null;

describe("displayChord", () => {
  test("no capo, no transposition: the chord as written, in the chosen naming", () => {
    const display = songDisplay(song("D"), { notation: "H", transpose: 0, capo: 0 });
    expect(displayChord(chord("Hm"), display)).toEqual({
      main: { root: "H", quality: "m", bass: null },
      sounding: null,
    });
    const english = songDisplay(song("D"), { notation: "B", transpose: 0, capo: 0 });
    expect(flat(displayChord(chord("Hm"), english).main)).toBe("Bm");
  });

  test("capo 2 in D: C shapes large, sounding chords small — as on the accepted guitar screen", () => {
    const display = songDisplay(song("D"), { notation: "H", transpose: 0, capo: 2 });
    const pairs = ["Hm", "D", "G", "A", "D/F#", "Asus4"].map((text) => {
      const shown = displayChord(chord(text), display);
      return `${flat(shown.main)} ${flat(shown.sounding)}`;
    });
    expect(pairs).toEqual(["Am Hm", "C D", "F G", "G A", "C/E D/F#", "Gsus4 Asus4"]);
    expect(capoLabel(2, display.shapeKey, "H")).toBe("2→C");
  });

  test("B flat with capo 3: keys read B, Eb, B/D — the guitar reads G, C, G/H", () => {
    const display = songDisplay(song("B"), { notation: "H", transpose: 0, capo: 3 });
    const shapes = ["B", "Eb", "F7", "B/D"].map((text) =>
      flat(displayChord(chord(text), display).main),
    );
    expect(shapes).toEqual(["G", "C", "D7", "G/H"]);
    expect(display.capoSuggestions.map((s) => capoLabel(s.capo, s.shapeKey, "H"))).toEqual([
      "1→A",
      "3→G",
      "6→E",
    ]);
  });

  test("transposition moves the sounding key and picks its accidentals", () => {
    const display = songDisplay(song("D"), { notation: "B", transpose: 1, capo: 0 });
    expect(keyLabel(display.soundingKey, "B")).toBe("Eb");
    expect(flat(displayChord(chord("A"), display).main)).toBe("Bb");
    expect(flat(displayChord(chord("A"), { ...display, notation: "H" }).main)).toBe("B");
  });

  test("a song without a key still shows chords", () => {
    const keyless = resolveSong(parse("# T\n## A\n| D |\n").doc);
    const display = songDisplay(keyless, { notation: "B", transpose: 2, capo: 0 });
    expect(keyLabel(display.soundingKey, "B")).toBe("—");
    expect(display.capoSuggestions).toEqual([]);
    expect(flat(displayChord(chord("D", "B"), display).main)).toBe("E");
  });
});

describe("foldRepeats", () => {
  const sections = (text: string) => resolveSong(parse(`# T\n${text}`).doc).sections;

  test("a section of one repeated line is shown like a section repeat", () => {
    const [chorus] = sections("## Chorus\n| F | C | G | Am | (2x)\n").map(foldRepeats);
    expect(chorus?.repeat).toBe(2);
    expect(chorus?.lines[0]?.repeat).toBe(1);
    expect(chorus?.bars).toBe(4);
  });

  test("both repeats multiply: `## Chorus x2` with a line `(2x)` is played four times", () => {
    const [chorus] = sections("## Chorus x2\n| F | C | x2\n").map(foldRepeats);
    expect(chorus?.repeat).toBe(4);
  });

  test("a line repeat among several lines stays on its line", () => {
    const shown = sections("## Verse\n| F | C | (2x)\n| G | Am |\n").map(foldRepeats);
    expect(shown[0]?.repeat).toBe(1);
    expect(shown[0]?.lines.map((line) => line.repeat)).toEqual([2, 1]);
    expect(hasLineRepeats(shown)).toBe(true);
  });

  test("a cue after the repeat is kept", () => {
    const [tag] = sections("## Tag\n| F | C | x2 quiet\n").map(foldRepeats);
    expect(tag?.repeat).toBe(2);
    expect(tag?.lines[0]?.cue).toBe("quiet");
    expect(hasLineRepeats([tag as NonNullable<typeof tag>])).toBe(false);
  });
});
