import { parse, resolveSong } from "@takt/format";
import { useMemo } from "react";
import { Link } from "wouter";
import { useApp } from "../app-context.tsx";
import type { MessageKey } from "../i18n/en.ts";
import { SectionTile } from "../song/SectionTile.tsx";
import { foldRepeats, songDisplay } from "../song/view.ts";
import {
  DEFAULT_DISPLAY_SIZES,
  DISPLAY_SIZE_KEYS,
  DISPLAY_SIZES,
  type DisplaySizeKey,
} from "../storage/display.ts";
import { BackIcon, MinusIcon, PlusIcon } from "../ui/icons.tsx";
import { IconButton } from "../ui/TopBar.tsx";

const LABELS: Record<DisplaySizeKey, MessageKey> = {
  chordSize: "display.chordSize",
  soundingSize: "display.soundingSize",
  lyricsSize: "display.lyricsSize",
  uiScale: "display.uiScale",
};

/**
 * What the preview plays: a capo, so the sounding chords show, and words, so the lyrics do.
 * The words are public domain (Silent Night, 1818).
 */
const PREVIEW = `# Preview
key: D
notation: B
time: 4/4
capo: 2

## Verse 1
| D | A/C# | Bm | G |
| D | A | G | D |
Silent night, holy night
All is calm, all is bright

## Chorus x2
| G | D | Em7 | Asus4 A |
`;

/** One size: its value, smaller and larger buttons and a slider between them. */
function SizeRow({ name }: { name: DisplaySizeKey }) {
  const { settings, data, t } = useApp();
  const range = DISPLAY_SIZES[name];
  const value = settings[name];
  const label = t(LABELS[name]);
  const set = (next: number) =>
    void data.setSetting(name, Math.min(range.max, Math.max(range.min, next)));
  return (
    <div className="border-b border-line py-2.5">
      <div className="flex items-baseline gap-2">
        <label htmlFor={`size-${name}`} className="min-w-0 flex-1 text-[15px] font-bold">
          {label}
        </label>
        <span className="text-[15px] font-extrabold tabular-nums">
          {value}
          {name === "uiScale" ? "%" : " px"}
        </span>
      </div>
      <div className="mt-1.5 flex items-center gap-2">
        <IconButton
          label={t("display.smaller", { name: label })}
          variant="surface"
          disabled={value <= range.min}
          onClick={() => set(value - range.step)}
        >
          <MinusIcon />
        </IconButton>
        <input
          id={`size-${name}`}
          type="range"
          min={range.min}
          max={range.max}
          step={range.step}
          value={value}
          onChange={(event) => set(Number(event.target.value))}
          className="h-11 min-w-0 flex-1 accent-[var(--accent)]"
        />
        <IconButton
          label={t("display.larger", { name: label })}
          variant="surface"
          disabled={value >= range.max}
          onClick={() => set(value + range.step)}
        >
          <PlusIcon />
        </IconButton>
      </div>
    </div>
  );
}

/**
 * Sizes of chords, sounding chords and lyrics, and the zoom of the whole interface, with a
 * song preview that shows every change at once (the sizes are CSS variables, see App.tsx).
 */
export function DisplayScreen() {
  const { settings, data, t } = useApp();
  const song = useMemo(() => resolveSong(parse(PREVIEW).doc, { instrument: "guitar" }), []);
  const options = {
    display: songDisplay(song, { notation: settings.notation, transpose: 0, capo: song.capo ?? 0 }),
    time: song.time,
    beatDots: settings.beatDots,
    soundingChords: true,
  };
  const changed = DISPLAY_SIZE_KEYS.some((key) => settings[key] !== DEFAULT_DISPLAY_SIZES[key]);

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-[52px] shrink-0 items-center gap-1 border-b border-line px-1">
        <Link
          href="/settings"
          aria-label={t("common.back")}
          className="grid size-11 shrink-0 place-items-center"
        >
          <BackIcon />
        </Link>
        <h1 className="truncate text-[17px] font-extrabold">{t("display.title")}</h1>
      </header>
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <section
          aria-label={t("display.preview")}
          // On a phone the preview stays on top while the sizes scroll under it.
          className="max-h-[45%] shrink-0 overflow-y-auto border-b border-line px-2.5 py-2 md:order-2 md:max-h-none md:min-w-0 md:flex-1 md:border-b-0 md:border-l"
        >
          <h2 className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
            {t("display.preview")}
          </h2>
          <div className="flex flex-col gap-1.5">
            {song.sections.map(foldRepeats).map((section) => (
              <SectionTile key={section.index} section={section} options={options} lyrics />
            ))}
          </div>
        </section>
        <main className="min-h-0 flex-1 overflow-y-auto px-3 pb-6 pt-2 md:max-w-md md:flex-none md:basis-[26rem]">
          <p className="text-[13px] font-medium text-muted">{t("display.hint")}</p>
          {DISPLAY_SIZE_KEYS.map((key) => (
            <SizeRow key={key} name={key} />
          ))}
          <button
            type="button"
            disabled={!changed}
            onClick={() => {
              for (const key of DISPLAY_SIZE_KEYS)
                void data.setSetting(key, DEFAULT_DISPLAY_SIZES[key]);
            }}
            className="mt-4 h-12 w-full rounded-control bg-surface text-[15px] font-bold disabled:text-muted"
          >
            {t("display.reset")}
          </button>
        </main>
      </div>
    </div>
  );
}
