import { type ReactNode, useEffect, useState } from "react";
import { useApp } from "../app-context.tsx";
import { backupBehind, exportBackup } from "./backup.ts";
import { DeviceIcon } from "./icons.tsx";
import { Sheet } from "./Sheet.tsx";

interface StorageFacts {
  /** The browser promised not to clear the app's data; null when it cannot say. */
  persisted: boolean | null;
  /** Bytes the app takes, when the browser tells. */
  usage: number | null;
}

async function readStorageFacts(): Promise<StorageFacts> {
  const storage = navigator.storage;
  const [persisted, estimate] = await Promise.all([
    storage?.persisted?.().catch(() => null) ?? null,
    storage?.estimate?.().catch(() => null) ?? null,
  ]);
  return { persisted, usage: estimate?.usage ?? null };
}

/**
 * Where the songs are stored, always in reach from the top bar of the main screens. Today that
 * is this device only; sync, when it comes, reports here too. A dot marks changes that are in
 * no backup yet.
 */
export function StorageButton() {
  const { songs, setlists, settings, data, t } = useApp();
  const [open, setOpen] = useState(false);
  const [facts, setFacts] = useState<StorageFacts | null>(null);
  const behind = backupBehind(settings.lastBackupAt, [...songs, ...setlists]);

  useEffect(() => {
    if (open) void readStorageFacts().then(setFacts);
  }, [open]);

  const label = behind ? t("storage.buttonBehind") : t("storage.button");
  const dateTime = new Intl.DateTimeFormat(settings.language, {
    dateStyle: "medium",
    timeStyle: "short",
  });

  return (
    <>
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="relative grid size-11 shrink-0 place-items-center rounded-control"
      >
        <DeviceIcon />
        {behind && (
          <span
            aria-hidden="true"
            className="absolute right-2 top-2 size-2.5 rounded-full border-2 border-bg bg-signal"
          />
        )}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={t("storage.title")}>
        <Block title={t("storage.device")}>
          <p>
            {t("storage.deviceText", {
              songs: t("library.songCount", { count: songs.length }),
              setlists: t("storage.setlistCount", { count: setlists.length }),
            })}
          </p>
          {facts?.persisted === true && <p className="mt-1">{t("storage.persisted")}</p>}
          {facts?.persisted === false && <p className="mt-1">{t("storage.notPersisted")}</p>}
          {facts?.usage != null && (
            <p className="mt-1">
              {t("storage.usage", {
                size: new Intl.NumberFormat(settings.language, {
                  style: "unit",
                  unit: facts.usage < 1e6 ? "kilobyte" : "megabyte",
                  unitDisplay: "short",
                  maximumFractionDigits: 1,
                }).format(facts.usage < 1e6 ? facts.usage / 1e3 : facts.usage / 1e6),
              })}
            </p>
          )}
        </Block>
        <Block title={t("storage.backup")}>
          <p>
            {settings.lastBackupAt === null
              ? t("library.noBackup")
              : t("library.lastBackup", { date: dateTime.format(settings.lastBackupAt) })}{" "}
            {behind && settings.lastBackupAt !== null && t("storage.changedSince")}
          </p>
          <button
            type="button"
            onClick={() => void exportBackup(data)}
            className={`mt-2 h-11 w-full rounded-control text-[15px] font-bold ${
              behind ? "bg-accent text-accent-fg" : "bg-surface text-text"
            }`}
          >
            {t("settings.backup")}
          </button>
          <p className="mt-2">{t("settings.restoreHint")}</p>
        </Block>
        <Block title={t("storage.sync")}>
          <p>{t("storage.syncText")}</p>
        </Block>
      </Sheet>
    </>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-b border-line py-3 last:border-b-0">
      <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted">
        {title}
      </h3>
      <div className="text-[14px] font-medium">{children}</div>
    </section>
  );
}
