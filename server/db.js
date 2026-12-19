// SQLite for the forum: one file, WAL, full fsync on every commit, migrations at start.
// Uses the SQLite built into Node (22.13+), so nothing native to build on the server.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export { REFERENCE_RE, newReference } from "../shared/reference.js";
export const nowIso = () => new Date().toISOString();

// Each entry is applied once, in order; schema_version remembers how far we got.
const MIGRATIONS = [
  `CREATE TABLE registrations (
     reference       TEXT PRIMARY KEY,
     submission_id   TEXT NOT NULL UNIQUE,
     full_name       TEXT NOT NULL,
     email           TEXT,
     phone           TEXT NOT NULL,
     status          TEXT NOT NULL,
     organisation    TEXT NOT NULL,
     level           TEXT,
     role            TEXT,
     interests       TEXT NOT NULL DEFAULT '[]',
     sessions        TEXT NOT NULL DEFAULT '[]',
     lunch           INTEGER NOT NULL DEFAULT 1,
     consent         INTEGER NOT NULL DEFAULT 1,
     source          TEXT NOT NULL DEFAULT 'web',
     notes           TEXT,
     registered_at   TEXT NOT NULL,
     checked_in_at   TEXT,
     updated_at      TEXT NOT NULL,
     sheet_synced_at TEXT
   );
   CREATE UNIQUE INDEX registrations_email_key ON registrations (email) WHERE email IS NOT NULL;
   CREATE INDEX registrations_updated ON registrations (updated_at);
   CREATE TABLE checkin_events (
     id        INTEGER PRIMARY KEY,
     event_id  TEXT NOT NULL UNIQUE,
     reference TEXT NOT NULL,
     action    TEXT NOT NULL,
     device    TEXT NOT NULL,
     device_at TEXT,
     server_at TEXT NOT NULL,
     detail    TEXT
   );
   CREATE INDEX checkin_events_server_at ON checkin_events (server_at);
   CREATE INDEX checkin_events_reference ON checkin_events (reference);`,
];

export function openDb(file) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec("CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)");
  let version = db.prepare("SELECT max(version) AS v FROM schema_version").get().v ?? 0;
  while (version < MIGRATIONS.length) {
    const next = version + 1;
    transaction(db, () => {
      db.exec(MIGRATIONS[next - 1]);
      db.prepare("INSERT INTO schema_version (version) VALUES (?)").run(next);
    });
    version = next;
  }
  return db;
}

// Run fn inside one write transaction; anything thrown rolls it back.
export function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

const list = (s) => { try { const v = JSON.parse(s || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };

// Database row -> the shape the site uses.
export const toRecord = (r) => r && {
  reference: r.reference,
  submissionId: r.submission_id,
  fullName: r.full_name,
  email: r.email,
  phone: r.phone,
  status: r.status,
  organisation: r.organisation,
  level: r.level,
  role: r.role,
  interests: list(r.interests),
  sessions: list(r.sessions),
  lunch: r.lunch ? "yes" : "no",
  consent: Boolean(r.consent),
  source: r.source,
  notes: r.notes,
  registeredAt: r.registered_at,
  checkedInAt: r.checked_in_at,
  updatedAt: r.updated_at,
};
