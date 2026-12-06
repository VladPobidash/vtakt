import { describe, expect, it } from "vitest";
import {
  type Facet,
  facetOptions,
  filterRows,
  selectionSize,
  toggleOption,
  usefulFacets,
} from "./facets.ts";

interface Row {
  name: string;
  key: string;
  flags: string[];
}
const rows: Row[] = [
  { name: "a", key: "D", flags: ["versions"] },
  { name: "b", key: "E", flags: ["versions", "warnings"] },
  { name: "c", key: "D", flags: [] },
];
const key: Facet<Row> = {
  id: "key",
  title: "Key",
  match: "any",
  options: (row) => [{ value: row.key, label: row.key }],
};
const flags: Facet<Row> = {
  id: "flags",
  title: "Only",
  match: "all",
  always: true,
  options: (row) => row.flags.map((flag) => ({ value: flag, label: flag })),
};
const names = (list: Row[]) => list.map((row) => row.name);

describe("facets", () => {
  it("counts the options the items have", () => {
    expect(facetOptions(rows, key)).toEqual([
      { value: "D", label: "D", count: 2 },
      { value: "E", label: "E", count: 1 },
    ]);
  });

  it("lets everything through without a choice", () => {
    expect(names(filterRows(rows, [key, flags], {}))).toEqual(["a", "b", "c"]);
  });

  it("matches any chosen option of one facet and every facet with a choice", () => {
    expect(names(filterRows(rows, [key], { key: ["D", "E"] }))).toEqual(["a", "b", "c"]);
    expect(names(filterRows(rows, [key, flags], { key: ["D"], flags: ["versions"] }))).toEqual([
      "a",
    ]);
  });

  it("matches all chosen options of an 'all' facet", () => {
    expect(names(filterRows(rows, [flags], { flags: ["versions", "warnings"] }))).toEqual(["b"]);
  });

  it("offers a facet with one option only when it is a yes/no trait", () => {
    const one = rows.map((row) => ({ ...row, key: "D" }));
    expect(usefulFacets(one, [key, flags]).map((facet) => facet.id)).toEqual(["flags"]);
    const none = rows.map((row) => ({ ...row, flags: [] }));
    expect(usefulFacets(none, [key, flags]).map((facet) => facet.id)).toEqual(["key"]);
  });

  it("toggles options and drops an empty facet", () => {
    const one = toggleOption({}, "key", "D");
    expect(one).toEqual({ key: ["D"] });
    const two = toggleOption(one, "flags", "versions");
    expect(selectionSize(two)).toBe(2);
    expect(toggleOption(two, "key", "D")).toEqual({ flags: ["versions"] });
  });
});
