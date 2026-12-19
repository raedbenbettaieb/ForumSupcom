import { expect, it } from "vitest";
import { REFERENCE_RE, newReference, openDb, toRecord, transaction } from "../../server/db.js";

const insert = (db, { ref, sub, email = null, name = "Amel" }) => db.prepare(
  `INSERT INTO registrations (reference, submission_id, full_name, email, phone, status, organisation, interests, sessions, lunch, consent, source, registered_at, updated_at)
   VALUES (?, ?, ?, ?, '22345678', 'Student', 'SUP''COM', '[]', '["Workshops"]', 1, 1, 'web', '2026-11-01T10:00:00.000Z', '2026-11-01T10:00:00.000Z')`,
).run(ref, sub, name, email);

it("creates the schema and round-trips a row", () => {
  const db = openDb(":memory:");
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all().map((r) => r.name);
  expect(tables).toEqual(expect.arrayContaining(["registrations", "checkin_events", "schema_version"]));
  const ref = newReference();
  expect(ref).toMatch(REFERENCE_RE);
  transaction(db, () => insert(db, { ref, sub: "sub-1", email: "amel@example.com" }));
  const rec = toRecord(db.prepare("SELECT * FROM registrations WHERE reference = ?").get(ref));
  expect(rec).toMatchObject({ reference: ref, fullName: "Amel", lunch: "yes", sessions: ["Workshops"], source: "web", checkedInAt: null, email: "amel@example.com" });
});

it("rolls a failed transaction back", () => {
  const db = openDb(":memory:");
  insert(db, { ref: "RDX-AAAAAAAA", sub: "s1" });
  expect(() => transaction(db, () => {
    insert(db, { ref: "RDX-BBBBBBBB", sub: "s2" });
    insert(db, { ref: "RDX-CCCCCCCC", sub: "s1" }); // duplicate submission id
  })).toThrow();
  expect(db.prepare("SELECT count(*) AS n FROM registrations").get().n).toBe(1);
});

it("rejects a second registration with the same email but allows two without email", () => {
  const db = openDb(":memory:");
  insert(db, { ref: "RDX-A1111111", sub: "s1", email: "a@x.io" });
  insert(db, { ref: "RDX-B1111111", sub: "s2" });
  insert(db, { ref: "RDX-C1111111", sub: "s3" });
  expect(() => insert(db, { ref: "RDX-D1111111", sub: "s4", email: "a@x.io" })).toThrow();
});

it("opens the same file twice without re-running migrations", async () => {
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const file = join(mkdtempSync(join(tmpdir(), "rdx-")), "r.sqlite");
  openDb(file).close();
  const db = openDb(file);
  expect(db.prepare("SELECT count(*) AS n FROM schema_version").get().n).toBe(1);
  db.close();
});
