import type { AppData } from "../storage/app-state.ts";
import { backupFileName, formatBundle } from "../storage/bundle.ts";
import { saveFile } from "./save-file.ts";

/** Saves everything on the device as one `.taktbundle` and remembers when; false if cancelled. */
export async function exportBackup(data: AppData): Promise<boolean> {
  const now = new Date();
  const saved = await saveFile(
    backupFileName(now),
    formatBundle(data.exportBundle(now)),
    "application/json",
  );
  if (saved) await data.setSetting("lastBackupAt", now.getTime());
  return saved;
}

/**
 * True when something was changed after the last backup, or there has never been one: the
 * storage icon then carries a dot.
 */
export function backupBehind(
  lastBackupAt: number | null,
  files: readonly { updatedAt: number }[],
): boolean {
  if (files.length === 0) return false;
  if (lastBackupAt === null) return true;
  return files.some((file) => file.updatedAt > lastBackupAt);
}
