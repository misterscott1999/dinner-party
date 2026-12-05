// Nightly database backup. Server-only.
// Once a day, after 3 a.m. (or as soon as the app is up, if the PC was off then), the database is copied with
// VACUUM INTO, which gives a clean, consistent file even while the app is in use. The copy goes to data/backups/
// and, if BACKUP_DIR is set in .env.local (e.g. a OneDrive folder), there too. The newest 30 are kept in each.
// Only family.db is backed up: never the Walmart key in data/walmart/ or the password in .env.local.
import fs from "node:fs";
import path from "node:path";
import { DATA_DIR, db } from "./db";
import { getSetting, setSetting } from "./plan";
import { today } from "./format";

const KEEP = 30;
const NAME = /^family-\d{4}-\d{2}-\d{2}\.db$/;
const AFTER_HOUR = 3;

export type BackupStatus = { at: string; file: string; bytes: number; copies: string[]; error: string };

export function backupDirs(): string[] {
  const extra = (process.env.BACKUP_DIR ?? "").trim();
  return [path.join(DATA_DIR, "backups"), ...(extra ? [extra] : [])];
}

export function lastBackup(): BackupStatus | null {
  try {
    return JSON.parse(getSetting("last_backup")) as BackupStatus;
  } catch {
    return null;
  }
}

/** How many backups are in the local folder, newest first. */
export function localBackups(): string[] {
  try {
    return fs.readdirSync(backupDirs()[0]).filter((f) => NAME.test(f)).sort().reverse();
  } catch {
    return [];
  }
}

export function backupNow(): BackupStatus {
  const [local, ...others] = backupDirs();
  const file = `family-${today()}.db`;
  const status: BackupStatus = { at: new Date().toISOString(), file, bytes: 0, copies: [], error: "" };
  try {
    fs.mkdirSync(local, { recursive: true });
    const tmp = path.join(local, `${file}.partial`);
    fs.rmSync(tmp, { force: true });
    db().prepare("VACUUM INTO ?").run(tmp);
    const dest = path.join(local, file);
    fs.renameSync(tmp, dest); // replaces an earlier copy from today
    status.bytes = fs.statSync(dest).size;
    status.copies.push(local);
    prune(local);
    for (const dir of others) {
      try {
        fs.mkdirSync(dir, { recursive: true });
        fs.copyFileSync(dest, path.join(dir, file));
        prune(dir);
        status.copies.push(dir);
      } catch (e) {
        status.error = `Couldn’t copy to ${dir}: ${(e as Error).message}`;
      }
    }
  } catch (e) {
    status.error = (e as Error).message;
  }
  setSetting("last_backup", JSON.stringify(status));
  if (status.error) console.error(`[backup] ${status.error}`);
  else console.log(`[backup] ${file} (${Math.round(status.bytes / 1024)} KB) -> ${status.copies.join(", ")}`);
  return status;
}

function prune(dir: string) {
  const old = fs.readdirSync(dir).filter((f) => NAME.test(f)).sort().reverse().slice(KEEP);
  for (const f of old) fs.rmSync(path.join(dir, f), { force: true });
}

/** Called hourly by instrumentation-node.ts. */
export function backupIfDue() {
  if (new Date().getHours() < AFTER_HOUR) return;
  const last = lastBackup();
  if (last && !last.error && last.file === `family-${today()}.db`) return;
  // After a failed try, wait 6 hours before the next one instead of retrying every hour.
  if (last?.error && Date.now() - Date.parse(last.at) < 6 * 3600_000) return;
  backupNow();
}
