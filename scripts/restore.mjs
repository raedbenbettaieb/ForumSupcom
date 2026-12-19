// Restores the live database from a backup file. STOP THE SERVER FIRST.
//   node --env-file-if-exists=.env scripts/restore.mjs data/backups/hourly-20261111-09.sqlite
// The current file is kept next to it as registrations.before-restore-<time>.sqlite.
import { copyFileSync, existsSync, renameSync, unlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

const [, , source] = process.argv;
if (!source || !existsSync(source)) {
  console.error("Usage: node scripts/restore.mjs <backup.sqlite>");
  process.exit(1);
}
const DATA_DIR = resolve(process.env.DATA_DIR || "./data");
const live = join(DATA_DIR, "registrations.sqlite");

// Refuse while the server holds the file (a write lock means it is running).
if (existsSync(live)) {
  const probe = new DatabaseSync(live);
  try {
    probe.exec("PRAGMA busy_timeout = 500; BEGIN IMMEDIATE; ROLLBACK;");
  } catch {
    console.error("The database is in use. Stop the REDIRECTION service, then run this again.");
    process.exit(1);
  } finally {
    probe.close();
  }
}

const check = new DatabaseSync(source, { readOnly: true });
const n = check.prepare("SELECT count(*) AS n FROM registrations").get().n;
check.close();

const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
if (existsSync(live)) {
  try {
    renameSync(live, join(DATA_DIR, `registrations.before-restore-${stamp}.sqlite`));
  } catch (err) {
    // Windows keeps the file locked while the server has it open.
    if (err.code === "EBUSY" || err.code === "EPERM") {
      console.error("The database is in use. Stop the REDIRECTION service (nssm stop Redirection), then run this again.");
      process.exit(1);
    }
    throw err;
  }
}
for (const suffix of ["-wal", "-shm"]) { try { unlinkSync(live + suffix); } catch { /* none */ } }
copyFileSync(source, live);
console.log(`Restored ${source} -> ${live} (${n} registrations). Start the service again.`);
