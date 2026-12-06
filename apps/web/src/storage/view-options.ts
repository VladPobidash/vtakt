/**
 * Columns of sections on the song screen. "auto": one column, and two or three in compact mode
 * on wider screens. A number is used from 48rem wide; a phone always shows one column.
 */
export type Columns = "auto" | 1 | 2 | 3;
export const COLUMN_CHOICES: Columns[] = ["auto", 1, 2, 3];

/** What a musician can switch on and off in the song view. */
export interface ViewOptions {
  beatDots: boolean;
  /** Guitar: the sounding chord under each capo shape. */
  soundingChords: boolean;
  bandNotes: boolean;
  /** Cues written for the instrument being viewed. */
  instrumentNotes: boolean;
  /** The words of each section, under its bars (never in compact mode). */
  lyrics: boolean;
  personalNotes: boolean;
  /** Open in compact mode. */
  compact: boolean;
  columns: Columns;
  /** The player toolbar under the song: auto-scroll, key, previous and next. */
  playerToolbar: boolean;
}

export type ViewOptionKey = keyof ViewOptions;
export const VIEW_OPTION_KEYS: ViewOptionKey[] = [
  "beatDots",
  "soundingChords",
  "bandNotes",
  "instrumentNotes",
  "lyrics",
  "personalNotes",
  "compact",
  "columns",
  "playerToolbar",
];
export const DEFAULT_VIEW_OPTIONS: ViewOptions = {
  beatDots: true,
  soundingChords: true,
  bandNotes: true,
  instrumentNotes: true,
  lyrics: true,
  personalNotes: true,
  compact: false,
  columns: "auto",
  playerToolbar: true,
};

/** The options set on one level only; everything else is inherited. */
export type ViewOverrides = Partial<ViewOptions>;
/** The three levels, from the most specific to the least (ADR 0009). */
export type ViewScope = "song" | "setlist" | "everywhere";

export interface ResolvedViewOptions {
  value: ViewOptions;
  /** The level each value comes from. */
  source: Record<ViewOptionKey, ViewScope>;
}

function setValue<K extends ViewOptionKey>(options: ViewOptions, key: K, value: ViewOptions[K]) {
  options[key] = value;
}

/** The most specific level that sets an option wins: song, then setlist, then everywhere. */
export function resolveViewOptions(
  everywhere: ViewOptions,
  setlist: ViewOverrides | undefined,
  song: ViewOverrides | undefined,
): ResolvedViewOptions {
  const value = { ...everywhere };
  const source = {} as Record<ViewOptionKey, ViewScope>;
  for (const key of VIEW_OPTION_KEYS) {
    source[key] = "everywhere";
    if (setlist?.[key] !== undefined) {
      setValue(value, key, setlist[key]);
      source[key] = "setlist";
    }
    if (song?.[key] !== undefined) {
      setValue(value, key, song[key]);
      source[key] = "song";
    }
  }
  return { value, source };
}

/** Sets or, with `undefined`, removes one option on a level. Returns undefined when nothing is left. */
export function withOverride<K extends ViewOptionKey>(
  overrides: ViewOverrides | undefined,
  key: K,
  value: ViewOptions[K] | undefined,
): ViewOverrides | undefined {
  const next: ViewOverrides = { ...overrides };
  if (value === undefined) delete next[key];
  else next[key] = value;
  return Object.keys(next).length > 0 ? next : undefined;
}
