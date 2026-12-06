import { describe, expect, test } from "vitest";
import { AppData } from "./app-state.ts";
import { DEFAULT_DISPLAY_SIZES, readDisplaySize } from "./display.ts";
import { createMemoryStore } from "./memory.ts";

describe("readDisplaySize", () => {
  test("the old small / medium / large chord sizes become pixels", () => {
    expect(readDisplaySize("chordSize", "s")).toBe(21);
    expect(readDisplaySize("chordSize", "m")).toBe(25);
    expect(readDisplaySize("chordSize", "l")).toBe(30);
  });

  test("a value out of range or not a number is brought back", () => {
    expect(readDisplaySize("chordSize", 200)).toBe(48);
    expect(readDisplaySize("lyricsSize", "big")).toBe(14);
    expect(readDisplaySize("uiScale", 112)).toBe(110);
    expect(readDisplaySize("soundingSize", undefined)).toBe(12);
  });
});

describe("display sizes in the settings", () => {
  test("start at the design's sizes and an old chord size is carried over", async () => {
    const fresh = await AppData.load(createMemoryStore(), { preferredLanguages: ["uk"] });
    expect(fresh.getState().settings).toMatchObject(DEFAULT_DISPLAY_SIZES);

    const store = createMemoryStore();
    await store.setSetting("chordSize", "l");
    const old = await AppData.load(store, { preferredLanguages: ["uk"] });
    expect(old.getState().settings.chordSize).toBe(30);
  });
});
