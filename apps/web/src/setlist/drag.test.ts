import { describe, expect, it } from "vitest";
import { dropIndex, shownIndex } from "./drag.ts";

const rows = [0, 1, 2, 3].map((i) => ({ top: i * 60, height: 60 }));

describe("dropIndex", () => {
  it("stays in place for a small move", () => {
    expect(dropIndex(rows, 1, 0)).toBe(1);
    expect(dropIndex(rows, 1, 55)).toBe(1);
    expect(dropIndex(rows, 1, -55)).toBe(1);
  });
  it("passes a row once its middle is crossed", () => {
    expect(dropIndex(rows, 1, 61)).toBe(2);
    expect(dropIndex(rows, 1, 91)).toBe(2);
    expect(dropIndex(rows, 1, 121)).toBe(3);
    expect(dropIndex(rows, 1, -61)).toBe(0);
  });
  it("is clamped to the ends", () => {
    expect(dropIndex(rows, 0, 10_000)).toBe(3);
    expect(dropIndex(rows, 3, -10_000)).toBe(0);
  });
  it("copes with rows of different heights", () => {
    const mixed = [
      { top: 0, height: 60 },
      { top: 60, height: 120 },
      { top: 180, height: 60 },
    ];
    // The first row's middle (30 + dy) must pass the second's (120).
    expect(dropIndex(mixed, 0, 89)).toBe(0);
    expect(dropIndex(mixed, 0, 91)).toBe(1);
  });
});

describe("shownIndex", () => {
  it("makes room between the old and the new place", () => {
    expect([0, 1, 2, 3].map((i) => shownIndex(i, 0, 2))).toEqual([2, 0, 1, 3]);
    expect([0, 1, 2, 3].map((i) => shownIndex(i, 3, 1))).toEqual([0, 2, 3, 1]);
    expect([0, 1, 2, 3].map((i) => shownIndex(i, 1, 1))).toEqual([0, 1, 2, 3]);
  });
});
