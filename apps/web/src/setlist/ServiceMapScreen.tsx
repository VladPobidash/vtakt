import {
  formatKey,
  parse,
  resolveSong,
  type Setlist,
  type SongDoc,
  transposeKey,
} from "@takt/format";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { useApp } from "../app-context.tsx";
import { MiniFormStrip } from "../song/FormTimeline.tsx";
import { VersionPicker } from "../song/VersionPicker.tsx";
import { BUNDLE_EXTENSION, formatBundle } from "../storage/bundle.ts";
import { ConfirmDialog } from "../ui/ConfirmDialog.tsx";
import { CloseIcon, GripIcon, PlayIcon, PlusIcon, ShareIcon, SlidersIcon } from "../ui/icons.tsx";
import { saveFile } from "../ui/save-file.ts";
import { IconButton, MainTopBar } from "../ui/TopBar.tsx";
import { shownIndex } from "./drag.ts";
import {
  addSong,
  entryForm,
  formatSetlist,
  move,
  readEntryKey,
  readSetlist,
  removeAt,
  setEntryForm,
  setMeta,
  transposeFor,
  updateEntry,
} from "./model.ts";
import { useDragReorder } from "./useDragReorder.ts";

/** The map of one service: songs in order with key, tempo, note for the night and form strip. */
export function ServiceMapScreen({ id }: { id: string }) {
  const { setlists, songs, settings, data, t } = useApp();
  const stored = setlists.find((setlist) => setlist.id === id);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [, navigate] = useLocation();

  useEffect(() => {
    if (stored && settings.lastSetlistId !== id) void data.setSetting("lastSetlistId", id);
  }, [stored, settings.lastSetlistId, id, data]);

  const read = stored ? readSetlist(stored.text, settings.notation) : null;
  const save = (next: Setlist) =>
    void data.saveSetlist({ id, text: formatSetlist(next), updatedAt: Date.now() });
  const main = useRef<HTMLElement>(null);
  const reorder = useDragReorder({
    scroller: main,
    count: read?.setlist.entries.length ?? 0,
    onMove: (from, to) => {
      if (read) save(move(read.setlist, from, to));
    },
  });

  const docs = useMemo(() => {
    const map = new Map<string, SongDoc>();
    for (const song of songs)
      map.set(song.id, parse(song.text, { defaultNotation: settings.notation }).doc);
    return map;
  }, [songs, settings.notation]);

  if (!stored || !read) {
    return (
      <div className="flex h-full flex-col">
        <MainTopBar current="nav.service" />
        <p className="px-4 text-muted">{t("setlist.notFound")}</p>
      </div>
    );
  }

  const { setlist, notation, date } = read;
  const title = setlist.title ?? id;
  const dateLabel = date
    ? new Intl.DateTimeFormat(settings.language, {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(new Date(`${date}T12:00:00`))
    : null;
  const base = `/setlists/${encodeURIComponent(id)}`;

  async function share() {
    const now = new Date();
    const bundle = data.exportSetlistBundle(
      id,
      setlist.entries.map((entry) => entry.song),
      now,
    );
    await saveFile(`${id}${BUNDLE_EXTENSION}`, formatBundle(bundle), "application/json");
  }

  return (
    <div className="flex h-full flex-col">
      <MainTopBar
        current="nav.service"
        actions={
          <>
            <IconButton
              label={editing ? t("setlist.doneEditing") : t("setlist.edit")}
              variant={editing ? "surface" : "plain"}
              onClick={() => setEditing(!editing)}
            >
              <SlidersIcon />
            </IconButton>
            <IconButton label={t("setlist.share")} onClick={() => void share()}>
              <ShareIcon />
            </IconButton>
          </>
        }
      />
      <div className="mx-auto flex w-full max-w-3xl shrink-0 items-center gap-3 border-b border-line px-3 pb-2">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-extrabold">{title}</h1>
          <p className="truncate text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
            {[dateLabel, t("library.songCount", { count: setlist.entries.length })]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <IconButton label={t("setlist.add")} variant="surface" onClick={() => setPicking(true)}>
          <PlusIcon />
        </IconButton>
        {setlist.entries.length > 0 && (
          <Link
            href={`${base}/1`}
            className="flex h-11 shrink-0 items-center gap-1.5 rounded-control bg-accent pl-3 pr-4 text-[15px] font-bold text-accent-fg"
          >
            <PlayIcon />
            {t("setlist.start")}
          </Link>
        )}
      </div>

      <main
        ref={main}
        className="mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-y-auto px-3 pb-6"
      >
        {editing && (
          <div className="grid grid-cols-[1fr_auto] gap-2 border-b border-line py-3">
            <label className="min-w-0">
              <span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
                {t("setlist.title")}
              </span>
              <input
                value={setlist.title ?? ""}
                onChange={(event) => save({ ...setlist, title: event.target.value })}
                className="h-11 w-full rounded-control bg-surface px-3 text-[16px] font-bold outline-none"
              />
            </label>
            <label>
              <span className="mb-1 block text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
                {t("setlist.date")}
              </span>
              <input
                type="date"
                value={date ?? ""}
                onChange={(event) => save(setMeta(setlist, "date", event.target.value))}
                className="h-11 rounded-control bg-surface px-2 text-[16px] font-bold outline-none"
              />
            </label>
          </div>
        )}
        {setlist.entries.length === 0 && (
          <button
            type="button"
            onClick={() => setPicking(true)}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-control bg-surface text-[15px] font-bold"
          >
            <PlusIcon />
            {t("setlist.addFirst")}
          </button>
        )}
        <ol>
          {setlist.entries.map((entry, index) => {
            const doc = docs.get(entry.song);
            const form = entryForm(entry);
            // Each entry plays its own version; a version the song does not have plays the main one.
            const song = doc ? resolveSong(doc, { form }) : undefined;
            const formMissing = song !== undefined && form !== null && song.formName === null;
            const name = song?.title ?? entry.song;
            const entryKey = readEntryKey(entry, notation);
            const key = song?.key
              ? transposeKey(song.key, transposeFor(song.key, entryKey))
              : entryKey;
            const meta = song
              ? [
                  song.tempo !== null ? `${song.tempo} ${t("song.bpm")}` : null,
                  `${song.time.beats}/${song.time.unit}`,
                  formMissing ? t("setlist.versionMissing", { name: form }) : null,
                ]
                  .filter(Boolean)
                  .join(" · ")
              : t("setlist.missing");
            return (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: a song may appear twice; the position is its identity
                key={index}
                ref={reorder.rowRef(index)}
                style={reorder.rowStyle(index)}
                className={`border-b border-line py-2.5 ${
                  reorder.drag?.from === index
                    ? "rounded-control bg-surface shadow-lg"
                    : reorder.drag
                      ? "bg-bg"
                      : ""
                }`}
              >
                <div className="flex items-stretch">
                  <Link href={`${base}/${index + 1}`} className="flex min-w-0 flex-1 gap-3">
                    <span className="w-5 shrink-0 text-[17px] font-extrabold text-muted">
                      {reorder.drag
                        ? shownIndex(index, reorder.drag.from, reorder.drag.to) + 1
                        : index + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline gap-3">
                        <span className="min-w-0 flex-1 truncate text-[17px] font-extrabold">
                          {name}
                        </span>
                        {form !== null && (
                          <span
                            title={
                              formMissing ? t("setlist.versionMissing", { name: form }) : undefined
                            }
                            className={`min-w-0 max-w-[40%] truncate text-[14px] font-bold ${formMissing ? "text-signal" : "text-muted"}`}
                          >
                            {form}
                          </span>
                        )}
                        {key && (
                          <span className="text-[17px] font-extrabold">
                            {formatKey(key, settings.notation)}
                          </span>
                        )}
                      </span>
                      <span className="mb-1.5 flex items-center gap-2 text-[13px] font-semibold text-muted">
                        <span className="min-w-0 truncate">{meta}</span>
                        {entry.note && !editing && (
                          <span className="truncate rounded-badge bg-surface2 px-1.5 py-0.5 text-[12px] font-bold text-text">
                            {entry.note}
                          </span>
                        )}
                      </span>
                      {song && <MiniFormStrip form={song.form} />}
                    </span>
                  </Link>
                  {setlist.entries.length > 1 && (
                    <button
                      type="button"
                      {...reorder.handleProps(index)}
                      aria-label={t("setlist.reorder", { title: name })}
                      title={t("setlist.reorderHint")}
                      className="-mr-2 ml-1 grid w-10 shrink-0 cursor-grab touch-none select-none place-items-center rounded-control text-muted active:cursor-grabbing"
                    >
                      <GripIcon />
                    </button>
                  )}
                </div>
                {editing && song && (song.forms.length > 0 || formMissing) && (
                  <div className="mt-2 pl-8">
                    <VersionPicker
                      variant="field"
                      forms={song.forms}
                      value={song.formName ?? form}
                      onChange={(next) => save(setEntryForm(setlist, index, next))}
                    />
                  </div>
                )}
                {editing && (
                  <div className="mt-2 flex items-center gap-1 pl-8">
                    <input
                      value={entry.note ?? ""}
                      onChange={(event) =>
                        save(updateEntry(setlist, index, { note: event.target.value || null }))
                      }
                      placeholder={t("setlist.note")}
                      aria-label={`${t("setlist.note")}: ${name}`}
                      className="h-11 min-w-0 flex-1 rounded-control bg-surface px-3 text-[16px] font-semibold outline-none placeholder:text-muted"
                    />
                    <IconButton
                      label={t("setlist.remove", { title: name })}
                      onClick={() => save(removeAt(setlist, index))}
                    >
                      <CloseIcon />
                    </IconButton>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
        {editing && (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="mt-6 h-11 w-full rounded-control border border-line text-[15px] font-bold text-muted"
          >
            {t("setlist.delete")}
          </button>
        )}
      </main>

      <SongPicker
        open={picking}
        songs={[...docs].map(([songId, doc]) => ({ id: songId, title: doc.title ?? songId }))}
        inSetlist={setlist.entries.map((entry) => entry.song)}
        onClose={() => setPicking(false)}
        // The picker stays open: a setlist is built in one go.
        onPick={(songId) => save(addSong(setlist, songId))}
      />
      <ConfirmDialog
        open={confirmDelete}
        title={t("setlist.deleteTitle", { title })}
        text={t("setlist.deleteText")}
        confirmLabel={t("editor.deleteConfirm")}
        cancelLabel={t("common.cancel")}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => void data.deleteSetlist(id).then(() => navigate("/library?tab=setlists"))}
      />
    </div>
  );
}

/**
 * A searchable list of the library's songs in a modal dialog. Each tap adds a song; songs
 * already in the setlist are marked with how many times they are there.
 */
function SongPicker(props: {
  open: boolean;
  songs: { id: string; title: string }[];
  /** Ids of the setlist's songs, in order. */
  inSetlist: string[];
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const { settings, t } = useApp();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const [added, setAdded] = useState(0);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (props.open && !element.open) {
      setQuery("");
      setAdded(0);
      element.showModal();
    }
    if (!props.open && element.open) element.close();
  }, [props.open]);

  const needle = query.trim().toLocaleLowerCase();
  const collator = new Intl.Collator(settings.language);
  const visible = props.songs
    .filter((song) => song.title.toLocaleLowerCase().includes(needle))
    .sort((a, b) => collator.compare(a.title, b.title));

  return (
    <dialog
      ref={dialog}
      aria-label={t("setlist.pick")}
      onCancel={(event) => {
        event.preventDefault();
        props.onClose();
      }}
      className="m-auto h-[min(32rem,calc(var(--app-height,100dvh)-2rem))] w-[min(26rem,calc(100vw-1.5rem))] rounded-control bg-bg p-0 text-text shadow-xl backdrop:bg-black/50"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-1 border-b border-line p-2">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("library.search")}
            aria-label={t("library.search")}
            className="h-11 min-w-0 flex-1 rounded-control bg-surface px-3 text-[16px] font-semibold outline-none placeholder:text-muted"
          />
          <button
            type="button"
            onClick={props.onClose}
            className="h-11 shrink-0 rounded-control bg-accent px-3 text-[15px] font-bold text-accent-fg"
          >
            {added > 0 ? t("setlist.pickDone", { count: added }) : t("filter.done")}
          </button>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-1">
          {visible.map((song) => {
            const times = props.inSetlist.filter((id) => id === song.id).length;
            return (
              <li key={song.id}>
                <button
                  type="button"
                  onClick={() => {
                    props.onPick(song.id);
                    setAdded(added + 1);
                  }}
                  className="flex min-h-11 w-full items-center gap-3 rounded-badge px-3 text-left hover:bg-surface"
                >
                  <span className="min-w-0 flex-1 truncate text-[15px] font-bold">
                    {song.title}
                  </span>
                  {times > 0 && (
                    <span className="shrink-0 rounded-badge bg-surface2 px-1.5 py-0.5 text-[12px] font-bold text-muted">
                      {times > 1
                        ? t("setlist.inSetlistTimes", { count: times })
                        : t("setlist.inSetlist")}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
          {visible.length === 0 && (
            <li className="px-3 py-3 text-muted">{t("library.nothingFound")}</li>
          )}
        </ul>
      </div>
    </dialog>
  );
}
