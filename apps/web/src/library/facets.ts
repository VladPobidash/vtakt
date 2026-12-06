/**
 * Filters for the library's lists, built from what the items have.
 * A facet is one trait — key, tempo, a song in a setlist — and its options are the values the
 * items actually carry, so a new trait is one more facet in a list, nothing else.
 */

export interface FacetOption {
  /** Stable value kept in the selection, independent of the interface language. */
  value: string;
  /** What the musician reads. */
  label: string;
}

export interface Facet<R> {
  id: string;
  title: string;
  /**
   * "any": an item matches when it has one of the chosen options (key D or E);
   * "all": when it has every chosen option (with versions and with warnings).
   */
  match: "any" | "all";
  options(row: R): FacetOption[];
  /** Order of the options in the list; by label when not given. */
  order?: (a: FacetOption, b: FacetOption) => number;
  /** Shown even when every item has the same single option (a yes/no trait). */
  always?: boolean;
}

/** Chosen options by facet id. */
export type Selection = Readonly<Record<string, readonly string[]>>;

export interface CountedOption extends FacetOption {
  count: number;
}

/** The options of a facet over all items, each with how many items have it. */
export function facetOptions<R>(rows: readonly R[], facet: Facet<R>): CountedOption[] {
  const found = new Map<string, CountedOption>();
  for (const row of rows) {
    for (const option of facet.options(row)) {
      const seen = found.get(option.value);
      if (seen) seen.count += 1;
      else found.set(option.value, { ...option, count: 1 });
    }
  }
  const order = facet.order ?? ((a, b) => a.label.localeCompare(b.label));
  return [...found.values()].sort(order);
}

/** Facets worth offering: more than one option, or a yes/no trait some item has. */
export function usefulFacets<R>(rows: readonly R[], facets: readonly Facet<R>[]): Facet<R>[] {
  return facets.filter((facet) => {
    const options = facetOptions(rows, facet);
    return facet.always ? options.length > 0 : options.length > 1;
  });
}

/** Items that pass every facet with a choice; facets without one let everything through. */
export function filterRows<R>(
  rows: readonly R[],
  facets: readonly Facet<R>[],
  selection: Selection,
): R[] {
  const active = facets.filter((facet) => (selection[facet.id]?.length ?? 0) > 0);
  if (active.length === 0) return [...rows];
  return rows.filter((row) =>
    active.every((facet) => {
      const chosen = selection[facet.id] ?? [];
      const has = new Set(facet.options(row).map((option) => option.value));
      return facet.match === "all"
        ? chosen.every((value) => has.has(value))
        : chosen.some((value) => has.has(value));
    }),
  );
}

/** Adds or removes one option. */
export function toggleOption(selection: Selection, facet: string, value: string): Selection {
  const chosen = selection[facet] ?? [];
  const next = chosen.includes(value) ? chosen.filter((v) => v !== value) : [...chosen, value];
  const { [facet]: _old, ...rest } = selection;
  return next.length > 0 ? { ...rest, [facet]: next } : rest;
}

/** How many options are chosen across all facets. */
export function selectionSize(selection: Selection): number {
  return Object.values(selection).reduce((sum, chosen) => sum + chosen.length, 0);
}
