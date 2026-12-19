// Writes a backup of the live database now (safe while the server runs).
//   npm run backup            -> data/backups/manual-YYYYMMDD-HHMMSS.sqlite
import { join, resolve } from "node:path";
import { openDb } from "../server/db.js";
import { backupNow } from "../server/backup.js";

const DATA_DIR = resolve(process.env.DATA_DIR || "./data");
const db = openDb(join(DATA_DIR, "registrations.sqlite"));
const stamp = new Date().toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
const file = backupNow(db, join(DATA_DIR, "backups"), `manual-${stamp}`);
const n = db.prepare("SELECT count(*) AS n FROM registrations").get().n;
db.close();
console.log(`Backup written: ${file} (${n} registrations)`);
