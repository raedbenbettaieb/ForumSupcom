import { expect, it } from "vitest";
import { mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { openDb } from "../../server/db.js";
import { backupNow, pruneBackups } from "../../server/backup.js";

it("writes a readable copy of the database", () => {
  const dir = mkdtempSync(join(tmpdir(), "rdx-bak-"));
  const db = openDb(join(dir, "live.sqlite"));
  db.prepare("INSERT INTO registrations (reference, submission_id, full_name, phone, status, organisation, registered_at, updated_at) VALUES ('RDX-A1111111', 's1', 'Amel', '1', 'Other', 'o', 'a', 'a')").run();
  const file = backupNow(db, join(dir, "backups"), "hourly-test");
  expect(file).toMatch(/hourly-test\.sqlite$/);
  const copy = new DatabaseSync(file, { readOnly: true });
  expect(copy.prepare("SELECT count(*) AS n FROM registrations").get().n).toBe(1);
  copy.close();
  db.close();
});

it("keeps only the newest N files of a prefix", () => {
  const dir = mkdtempSync(join(tmpdir(), "rdx-prune-"));
  for (let i = 1; i <= 5; i++) writeFileSync(join(dir, `hourly-2026111${i}-00.sqlite`), "x");
  writeFileSync(join(dir, "daily-20261110.sqlite"), "x");
  pruneBackups(dir, "hourly-", 3);
  const left = readdirSync(dir).sort();
  expect(left).toEqual(["daily-20261110.sqlite", "hourly-20261113-00.sqlite", "hourly-20261114-00.sqlite", "hourly-20261115-00.sqlite"]);
});
