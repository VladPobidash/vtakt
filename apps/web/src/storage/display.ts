/**
 * Sizes on screen, set on the "Display" settings page and stored on the device (ADR 0008).
 * They become CSS variables on the document (see `App.tsx`): chords, sounding chords and
 * lyrics on the song screen, and a zoom of the whole interface.
 */
export interface DisplaySizes {
  /** Root of a chord name on the song screen, in CSS pixels; quality and bass scale with it. */
  chordSize: number;
  /** The small sounding chord under a capo shape, in CSS pixels. */
  soundingSize: number;
  /** Lyrics under a section's bars, in CSS pixels (the vocal view draws them 20% larger). */
  lyricsSize: number;
  /** The whole interface, in percent. */
  uiScale: number;
}

export type DisplaySizeKey = keyof DisplaySizes;

export const DISPLAY_SIZES: Record<
  DisplaySizeKey,
  { min: number; max: number; step: number; default: number }
> = {
  chordSize: { min: 16, max: 48, step: 1, default: 25 },
  soundingSize: { min: 9, max: 24, step: 1, default: 12 },
  lyricsSize: { min: 11, max: 30, step: 1, default: 14 },
  uiScale: { min: 80, max: 150, step: 5, default: 100 },
};
export const DISPLAY_SIZE_KEYS = Object.keys(DISPLAY_SIZES) as DisplaySizeKey[];

export const DEFAULT_DISPLAY_SIZES: DisplaySizes = {
  chordSize: DISPLAY_SIZES.chordSize.default,
  soundingSize: DISPLAY_SIZES.soundingSize.default,
  lyricsSize: DISPLAY_SIZES.lyricsSize.default,
  uiScale: DISPLAY_SIZES.uiScale.default,
};

/** Until 0.7 the chord size was a choice of three. */
const OLD_CHORD_SIZES: Record<string, number> = { s: 21, m: 25, l: 30 };

/** A stored size as a number in its range; an old or broken value becomes the nearest sensible one. */
export function readDisplaySize(key: DisplaySizeKey, saved: unknown): number {
  const range = DISPLAY_SIZES[key];
  const value =
    typeof saved === "number" && Number.isFinite(saved)
      ? saved
      : key === "chordSize" && typeof saved === "string"
        ? (OLD_CHORD_SIZES[saved] ?? range.default)
        : range.default;
  return Math.min(range.max, Math.max(range.min, Math.round(value / range.step) * range.step));
}
