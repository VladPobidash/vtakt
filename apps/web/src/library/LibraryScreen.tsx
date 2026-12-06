import { formatKey, parse, resolveSong } from "@takt/format";
import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useApp } from "../app-context.tsx";
import { newSongText } from "../editor/template.ts";
import { requestPersistentStorage } from "../pwa.ts";
import { newSetlistText, readSetlist } from "../setlist/model.ts";
import { MiniFormStrip } from "../song/FormTimeline.tsx";
import { type Bundle, parseBundle, songFilesBundle } from "../storage/bundle.ts";
import { ConfirmDialog } from "../ui/ConfirmDialog.tsx";
import { InstallHint } from "../ui/InstallHint.tsx";
import { ImportIcon, PlusIcon } from "../ui/icons.tsx";
import { IconButton, MainTopBar } from "../ui/TopBar.tsx";
import { UpdateNotice } from "../ui/UpdateNotice.tsx";
import { filterRows, type Selection, selectionSize, usefulFacets } from "./facets.ts";
import { ActiveFilters, ListToolsSheet, SearchRow } from "./ListTools.tsx";
import { useRemembered } from "./remembered.ts";
import {
  isoToday,
  matchesSetlist,
  readSetlistSort,
  SETLIST_SORTS,
  type SetlistRow,
  setlistFacets,
  sortSetlists,
} from "./setlists.ts";
import { readSongSort, SONG_SORTS, type SongRow, songFacets, sortSongs } from "./songs.ts";

export function LibraryScreen() {
  const { songs, setlists, settings, data, t } = useApp();
  const [songQuery, setSongQuery] = useRemembered("library.songs.query", "");
  const [setlistQuery, setSetlistQuery] = useRemembered("library.setlists.query", "");
  const [songFilters, setSongFilters] = useRemembered<Selection>("library.songs.filters", {});
  const [setlistFilters, setSetlistFilters] = useRemembered<Selection>(
    "library.setlists.filters",
    {},
  );
  const [tools, setTools] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // An import waiting for the answer to "update what is already here?".
  const [pending, setPending] = useState<{
    bundles: Bundle[];
    songs: string[];
    setlists: string[];
  } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [, navigate] = useLocation();
  const tab = new URLSearchParams(useSearch()).get("tab") === "setlists" ? "setlists" : "songs";

  async function createSetlist() {
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const title = t("library.newSetlistTitle");
    const setlist = await data.createSetlist(
      `${title} ${date}`,
      newSetlistText(title, date, settings.notation),
    );
    requestPersistentStorage();
    navigate(`/setlists/${encodeURIComponent(setlist.id)}`);
  }

  async function createSong() {
    const title = t("library.newTitle");
    const song = await data.createSong(title, newSongText(title, settings.notation));
    requestPersistentStorage();
    navigate(`/songs/${encodeURIComponent(song.id)}/edit?new=1`);
  }

  const collator = useMemo(() => new Intl.Collator(settings.language), [settings.language]);

  /** Songs and setlists read once per change: titles, keys and which setlists play a song. */
  const { songRows, setlistRows } = useMemo(() => {
    const songs_ = songs.map((stored): SongRow => {
      const { doc, diagnostics } = parse(stored.text, { defaultNotation: settings.notation });
      return {
        id: stored.id,
        song: resolveSong(doc),
        warnings: diagnostics.filter((d) => d.severity !== "info").length,
        updatedAt: stored.updatedAt,
        setlists: 0,
      };
    });
    const byId = new Map(songs_.map((row) => [row.id, row]));
    const setlists_ = setlists.map((stored): SetlistRow => {
      const { setlist, date } = readSetlist(stored.text, settings.notation);
      const ids = setlist.entries.map((entry) => entry.song);
      for (const id of new Set(ids)) {
        const row = byId.get(id);
        if (row) row.setlists += 1;
      }
      return {
        id: stored.id,
        title: setlist.title ?? stored.id,
        date,
        songs: ids.map((id) => ({ id, title: byId.get(id)?.song.title ?? id })),
        updatedAt: stored.updatedAt,
      };
    });
    return { songRows: songs_, setlistRows: setlists_ };
  }, [songs, setlists, settings.notation]);

  const songSort = readSongSort(settings.songSort);
  const allSongFacets = useMemo(() => songFacets(t, settings.notation), [t, settings.notation]);
  const songFacetList = useMemo(
    () => usefulFacets(songRows, allSongFacets),
    [songRows, allSongFacets],
  );
  const songNeedle = songQuery.trim().toLocaleLowerCase();
  const visibleSongs = sortSongs(
    filterRows(songRows, songFacetList, songFilters).filter(
      (row) =>
        !songNeedle ||
        `${row.song.title ?? ""} ${row.id} ${row.song.artist ?? ""}`
          .toLocaleLowerCase()
          .includes(songNeedle),
    ),
    songSort,
    collator,
  );

  const setlistSort = readSetlistSort(settings.setlistSort);
  const allSetlistFacets = useMemo(() => setlistFacets(t, isoToday()), [t]);
  const setlistFacetList = useMemo(
    () => usefulFacets(setlistRows, allSetlistFacets),
    [setlistRows, allSetlistFacets],
  );
  const setlistNeedle = setlistQuery.trim().toLocaleLowerCase();
  const visibleSetlists = sortSetlists(
    filterRows(setlistRows, setlistFacetList, setlistFilters).filter((row) =>
      matchesSetlist(row, setlistNeedle),
    ),
    setlistSort,
    collator,
  );

  const onSongs = tab === "songs";
  const songSorts = SONG_SORTS.map((value) => ({ value, label: t(`sort.song.${value}`) }));
  const setlistSorts = SETLIST_SORTS.map((value) => ({
    value,
    label: t(`sort.setlist.${value}`),
  }));
  const selection = onSongs ? songFilters : setlistFilters;
  const sortChanged = onSongs ? songSort !== "title" : setlistSort !== "newest";
  const shown = onSongs ? visibleSongs.length : visibleSetlists.length;
  const resetTools = () => {
    if (onSongs) {
      setSongFilters({});
      void data.setSetting("songSort", "title");
    } else {
      setSetlistFilters({});
      void data.setSetting("setlistSort", "newest");
    }
  };

  async function importFiles(list: FileList | null) {
    const files = [...(list ?? [])];
    if (files.length === 0) return;
    const bundles: Bundle[] = [];
    const songFiles: { name: string; text: string }[] = [];
    for (const file of files) {
      const text = await file.text();
      const bundle = parseBundle(text);
      if (bundle) bundles.push(bundle);
      else if (/\.(takt|txt)$/i.test(file.name)) songFiles.push({ name: file.name, text });
      else {
        setMessage(t("library.notReadable", { name: file.name }));
        return;
      }
    }
    if (songFiles.length > 0) bundles.push(songFilesBundle(songFiles));
    // One question for the whole import: what it would replace, over all its files.
    const changes = bundles.map((bundle) => data.bundleChanges(bundle));
    const songIds = [...new Set(changes.flatMap((change) => change.songs))];
    const setlistIds = [...new Set(changes.flatMap((change) => change.setlists))];
    if (songIds.length + setlistIds.length > 0)
      setPending({ bundles, songs: songIds, setlists: setlistIds });
    else await finishImport(bundles, false);
  }

  async function finishImport(bundles: Bundle[], update: boolean) {
    setPending(null);
    let added = 0;
    let updated = 0;
    let unchanged = 0;
    for (const bundle of bundles) {
      const result = await data.importBundle(bundle, { update });
      added += result.added;
      updated += result.updated;
      unchanged += result.unchanged;
    }
    requestPersistentStorage();
    const parts: string[] = [];
    if (added > 0 || updated === 0) parts.push(t("library.imported", { count: added }));
    if (updated > 0) parts.push(t("library.updated", { count: updated }));
    if (unchanged > 0) parts.push(t("library.unchanged", { count: unchanged }));
    setMessage(parts.join(" · "));
  }

  const titleOf = (id: string) => songRows.find((row) => row.id === id)?.song.title ?? id;
  const setlistTitleOf = (id: string) => setlistRows.find((row) => row.id === id)?.title ?? id;

  return (
    <div className="flex h-full flex-col">
      <MainTopBar
        current="nav.library"
        actions={
          <>
            <IconButton label={t("library.import")} onClick={() => input.current?.click()}>
              <ImportIcon />
            </IconButton>
            <input
              ref={input}
              type="file"
              // No `accept`: iOS greys out a file whose extension it does not know
              // (`.taktbundle`, `.takt`), so the picker offers every file and
              // `importFiles` decides by the content.
              multiple
              hidden
              onChange={(event) => {
                void importFiles(event.target.files);
                event.target.value = "";
              }}
            />
            <button
              type="button"
              aria-label={tab === "songs" ? t("library.new") : t("library.newSetlist")}
              title={tab === "songs" ? t("library.new") : t("library.newSetlist")}
              onClick={() => void (tab === "songs" ? createSong() : createSetlist())}
              className="grid size-11 shrink-0 place-items-center rounded-control bg-accent text-accent-fg"
            >
              <PlusIcon />
            </button>
          </>
        }
      />
      <div className="shrink-0 px-3 pb-2">
        <SearchRow
          query={onSongs ? songQuery : setlistQuery}
          onQuery={onSongs ? setSongQuery : setSetlistQuery}
          placeholder={onSongs ? t("library.search") : t("library.searchSetlists")}
          active={selectionSize(selection)}
          onOpenTools={() => setTools(true)}
        />
        <div role="tablist" className="mt-1 flex gap-4 border-b border-line">
          {(["songs", "setlists"] as const).map((value) => (
            <Link
              key={value}
              href={value === "songs" ? "/library" : "/library?tab=setlists"}
              role="tab"
              aria-selected={tab === value}
              replace
              className={`flex h-10 items-center gap-1.5 border-b-[3px] text-[15px] ${
                tab === value
                  ? "border-signal font-extrabold"
                  : "border-transparent font-semibold text-muted"
              }`}
            >
              {t(value === "songs" ? "library.songs" : "library.setlists")}
              <span className="font-semibold text-muted">
                {value === "songs" ? songRows.length : setlistRows.length}
              </span>
            </Link>
          ))}
        </div>
        {onSongs ? (
          <ActiveFilters
            rows={songRows}
            facets={songFacetList}
            selection={songFilters}
            onSelection={setSongFilters}
            sortLabel={
              sortChanged ? t("filter.sortedBy", { name: t(`sort.song.${songSort}`) }) : null
            }
            onOpenTools={() => setTools(true)}
            onReset={resetTools}
            shown={shown}
          />
        ) : (
          <ActiveFilters
            rows={setlistRows}
            facets={setlistFacetList}
            selection={setlistFilters}
            onSelection={setSetlistFilters}
            sortLabel={
              sortChanged ? t("filter.sortedBy", { name: t(`sort.setlist.${setlistSort}`) }) : null
            }
            onOpenTools={() => setTools(true)}
            onReset={resetTools}
            shown={shown}
          />
        )}
        <UpdateNotice />
        <InstallHint />
        {message && (
          <p
            role="status"
            className="mt-2 rounded-badge bg-surface px-3 py-2 text-[13px] font-semibold"
          >
            {message}
          </p>
        )}
      </div>
      <main className="mx-auto min-h-0 w-full max-w-3xl flex-1 overflow-y-auto px-3 pb-4">
        {tab === "songs" && (
          <>
            {songRows.length === 0 && <p className="py-6 text-muted">{t("library.empty")}</p>}
            {songRows.length > 0 && visibleSongs.length === 0 && (
              <p className="py-6 text-muted">{t("library.nothingFound")}</p>
            )}
            <ul>
              {visibleSongs.map(({ id, song, warnings }) => (
                <li key={id} className="border-b border-line">
                  <Link href={`/songs/${encodeURIComponent(id)}`} className="block py-2.5">
                    <div className="flex items-baseline gap-3">
                      <span className="min-w-0 flex-1 truncate text-[17px] font-extrabold">
                        {song.title ?? id}
                      </span>
                      {song.key && (
                        <span className="text-[17px] font-extrabold">
                          {formatKey(song.key, settings.notation)}
                        </span>
                      )}
                    </div>
                    <p className="mb-1.5 truncate text-[13px] font-semibold text-muted">
                      {[
                        song.tempo !== null ? `${song.tempo} ${t("song.bpm")}` : null,
                        `${song.time.beats}/${song.time.unit}`,
                        t("library.sections", { count: song.sections.length }),
                        song.forms.length > 0
                          ? t("library.versions", { count: song.forms.length + 1 })
                          : null,
                        warnings > 0 ? t("library.warnings", { count: warnings }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <MiniFormStrip form={song.form} />
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        {tab === "setlists" && (
          <>
            {setlistRows.length === 0 && (
              <p className="py-6 text-muted">{t("library.noSetlists")}</p>
            )}
            {setlistRows.length > 0 && visibleSetlists.length === 0 && (
              <p className="py-6 text-muted">{t("library.nothingFound")}</p>
            )}
            <ul>
              {visibleSetlists.map(({ id, title, date, songs: entries }) => (
                <li key={id} className="border-b border-line">
                  <Link href={`/setlists/${encodeURIComponent(id)}`} className="block py-2.5">
                    <span className="block truncate text-[17px] font-extrabold">{title}</span>
                    <span className="block truncate text-[13px] font-semibold text-muted">
                      {[
                        date
                          ? new Intl.DateTimeFormat(settings.language, {
                              dateStyle: "medium",
                            }).format(new Date(`${date}T12:00:00`))
                          : null,
                        t("library.songCount", { count: entries.length }),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
      <ConfirmDialog
        open={pending !== null}
        title={t("library.updateTitle")}
        text={t("library.updateText")}
        confirmLabel={t("library.update")}
        cancelLabel={t("common.cancel")}
        onConfirm={() => pending && void finishImport(pending.bundles, true)}
        secondary={{
          label: t("library.keepBoth"),
          onClick: () => pending && void finishImport(pending.bundles, false),
        }}
        onCancel={() => setPending(null)}
      >
        {pending && (
          <div className="mt-3 max-h-[calc(var(--app-height)*0.4)] overflow-y-auto text-[14px] font-semibold">
            {pending.songs.length > 0 && (
              <>
                <h3 className="text-[13px] font-bold text-muted">{t("library.songs")}</h3>
                <ul className="mb-2">
                  {pending.songs.map((id) => (
                    <li key={id} className="truncate">
                      {titleOf(id)}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {pending.setlists.length > 0 && (
              <>
                <h3 className="text-[13px] font-bold text-muted">{t("library.setlists")}</h3>
                <ul>
                  {pending.setlists.map((id) => (
                    <li key={id} className="truncate">
                      {setlistTitleOf(id)}
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </ConfirmDialog>
      {onSongs ? (
        <ListToolsSheet
          open={tools}
          onClose={() => setTools(false)}
          title={t("filter.songsTitle")}
          sorts={songSorts}
          sort={songSort}
          onSort={(value) => void data.setSetting("songSort", value)}
          rows={songRows}
          facets={songFacetList}
          selection={songFilters}
          onSelection={setSongFilters}
          onReset={resetTools}
          canReset={sortChanged || selectionSize(songFilters) > 0}
          showLabel={t("filter.showSongs", { count: shown })}
        />
      ) : (
        <ListToolsSheet
          open={tools}
          onClose={() => setTools(false)}
          title={t("filter.setlistsTitle")}
          sorts={setlistSorts}
          sort={setlistSort}
          onSort={(value) => void data.setSetting("setlistSort", value)}
          rows={setlistRows}
          facets={setlistFacetList}
          selection={setlistFilters}
          onSelection={setSetlistFilters}
          onReset={resetTools}
          canReset={sortChanged || selectionSize(setlistFilters) > 0}
          showLabel={t("filter.showSetlists", { count: shown })}
        />
      )}
    </div>
  );
}
