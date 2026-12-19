// Backups of the SQLite file: consistent copies made with VACUUM INTO while the server
// runs. Hourly (last 48 kept) and daily (last 30 kept), in DATA_DIR/backups.
import { mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { join } from "node:path";

const pad = (n) => String(n).padStart(2, "0");
export const hourlyLabel = (d = new Date()) => `hourly-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}`;
export const dailyLabel = (d = new Date()) => `daily-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;

// Write DATA_DIR/backups/<label>.sqlite and return its path.
export function backupNow(db, dir, label = hourlyLabel()) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${label}.sqlite`);
  try { unlinkSync(file); } catch { /* no previous copy with this name */ }
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  return file;
}

// Delete the oldest files whose name starts with `prefix`, keeping the newest `keep`.
export function pruneBackups(dir, prefix, keep) {
  let names;
  try { names = readdirSync(dir).filter((n) => n.startsWith(prefix) && n.endsWith(".sqlite")).sort(); } catch { return; }
  for (const n of names.slice(0, Math.max(0, names.length - keep))) {
    try { unlinkSync(join(dir, n)); } catch (err) { console.warn("could not delete old backup", n, err.message); }
  }
}

export function startBackupSchedule(db, dir, { hourlyKeep = 48, dailyKeep = 30 } = {}) {
  const run = (label, prefix, keep) => {
    try {
      const file = backupNow(db, dir, label);
      pruneBackups(dir, prefix, keep);
      console.log(`backup written: ${file}`);
    } catch (err) {
      console.error("backup failed:", err.message);
    }
  };
  let lastDay = null;
  const tick = () => {
    run(hourlyLabel(), "hourly-", hourlyKeep);
    const day = dailyLabel();
    if (day !== lastDay) { lastDay = day; run(day, "daily-", dailyKeep); }
  };
  // First one a minute after start (so a crash loop doesn't churn files), then hourly.
  const first = setTimeout(tick, 60_000);
  const interval = setInterval(tick, 3600_000);
  first.unref?.(); interval.unref?.();
  return { stop() { clearTimeout(first); clearInterval(interval); }, runNow: tick };
}
