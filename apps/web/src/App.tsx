import { lazy, Suspense, useEffect, useMemo } from "react";
import { Redirect, Route, Switch } from "wouter";
import { AppContext, type App as AppValue } from "./app-context.tsx";
import { EditorScreen } from "./editor/EditorScreen.tsx";
import { VersionsScreen } from "./editor/VersionsScreen.tsx";
import { type Translate, translate } from "./i18n/index.ts";
import { LibraryScreen } from "./library/LibraryScreen.tsx";
import { ServiceMapScreen } from "./setlist/ServiceMapScreen.tsx";
import { SetlistSongScreen } from "./setlist/SetlistSongScreen.tsx";
import { SongScreen } from "./song/SongScreen.tsx";
import { type AppData, useAppState } from "./storage/app-state.ts";

// Settings bring the Base UI combobox with them; loading them on demand keeps the song
// screen within its JavaScript budget (ADR 0003). The chunk is precached like everything else.
const SettingsScreen = lazy(() =>
  import("./settings/SettingsScreen.tsx").then((module) => ({ default: module.SettingsScreen })),
);
const DisplayScreen = lazy(() =>
  import("./settings/DisplayScreen.tsx").then((module) => ({ default: module.DisplayScreen })),
);

export function App({ data }: { data: AppData }) {
  const state = useAppState(data);
  const { language, theme, chordSize, soundingSize, lyricsSize, uiScale } = state.settings;

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    if (theme === "system") delete root.dataset.theme;
    else root.dataset.theme = theme;
  }, [language, theme]);

  // Sizes from the "Display" settings (storage/display.ts). The interface is zoomed only when
  // it is not at 100%, so a device that never changed it lays out exactly as before.
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--chord-size", `${chordSize}px`);
    root.style.setProperty("--sounding-size", `${soundingSize}px`);
    root.style.setProperty("--lyrics-size", `${lyricsSize}px`);
    if (uiScale === 100) delete root.dataset.zoom;
    else root.dataset.zoom = "";
    root.style.setProperty("--ui-scale", String(uiScale / 100));
  }, [chordSize, soundingSize, lyricsSize, uiScale]);

  const last = state.settings.lastSetlistId;
  const lastSetlist =
    last && state.setlists.some((setlist) => setlist.id === last)
      ? `/setlists/${encodeURIComponent(last)}`
      : null;

  const app = useMemo<AppValue>(() => {
    const t: Translate = (key, params) => translate(language, key, params);
    return { ...state, data, t };
  }, [state, data, language]);

  return (
    <AppContext value={app}>
      <Switch>
        <Route path="/library" component={LibraryScreen} />
        <Route path="/settings/display">
          <Suspense fallback={null}>
            <DisplayScreen />
          </Suspense>
        </Route>
        <Route path="/settings">
          <Suspense fallback={null}>
            <SettingsScreen />
          </Suspense>
        </Route>
        <Route path="/setlists/:id/:position">
          {(params) => (
            <SetlistSongScreen setlistId={params.id} position={Number(params.position)} />
          )}
        </Route>
        <Route path="/setlists/:id">
          {(params) => <ServiceMapScreen key={params.id} id={params.id} />}
        </Route>
        <Route path="/songs/:id/versions">
          {(params) => <VersionsScreen key={params.id} id={params.id} />}
        </Route>
        <Route path="/songs/:id/edit">
          {(params) => <EditorScreen key={params.id} id={params.id} />}
        </Route>
        <Route path="/songs/:id">{(params) => <SongScreen key={params.id} id={params.id} />}</Route>
        <Route path="/service">
          {/* The "Service" section: the setlist that was open last, otherwise the list of setlists. */}
          <Redirect to={lastSetlist ?? "/library?tab=setlists"} replace />
        </Route>
        <Route>
          {/* "/" and unknown paths: back to where the musician was, otherwise the library. */}
          <Redirect to={lastSetlist ?? "/library"} replace />
        </Route>
      </Switch>
    </AppContext>
  );
}
