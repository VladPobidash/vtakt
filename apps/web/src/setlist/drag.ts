/**
 * Where a dragged row lands, from the rows' places measured when the drag began. Pure, so the
 * screen's pointer handling stays thin and this is tested on its own.
 */

export interface RowBox {
  top: number;
  height: number;
}

/** The index the row at `from` moves to when it has been dragged by `dy` pixels. */
export function dropIndex(rows: readonly RowBox[], from: number, dy: number): number {
  const dragged = rows[from];
  if (!dragged) return from;
  const center = dragged.top + dy + dragged.height / 2;
  let to = 0;
  rows.forEach((row, index) => {
    if (index !== from && center > row.top + row.height / 2) to += 1;
  });
  return to;
}

/**
 * The position a row shows while another is dragged from `from` to `to`: rows in between make
 * room by one place.
 */
export function shownIndex(index: number, from: number, to: number): number {
  if (index === from) return to;
  if (from < to && index > from && index <= to) return index - 1;
  if (to < from && index >= to && index < from) return index + 1;
  return index;
}
