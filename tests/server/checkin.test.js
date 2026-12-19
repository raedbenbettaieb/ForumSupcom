import { beforeEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { createApp } from "../../server/app.js";
import { openDb } from "../../server/db.js";
import { issueToken } from "../../server/auth.js";

const env = { CHECKIN_PASSWORD_SHA256: createHash("sha256").update("open sesame").digest("hex"), CHECKIN_TOKEN_SECRET: "s" };
const person = (n) => ({
  fullName: `Person ${n}`, email: `p${n}@example.com`, phone: `2234567${n}`, status: n === 1 ? "Student" : "Professional",
  organisation: "SUP'COM", level: n === 1 ? "Master" : "", sessions: ["Workshops"], consent: true, submissionId: `sub-0000000${n}`,
});
let app, db, refA, refB;
const call = (path, { method = "GET", body, auth = true } = {}) => app.request(path, {
  method, headers: { ...(body ? { "content-type": "application/json" } : {}), ...(auth ? { authorization: `Bearer ${issueToken(env)}` } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});
const sync = (events, device = "Door 1") => call("/api/checkin/sync", { method: "POST", body: { device, events } }).then((r) => r.json());

beforeEach(async () => {
  db = openDb(":memory:");
  app = createApp({ db, env, sheet: { schedule() {} } });
  refA = (await (await call("/api/register", { method: "POST", body: person(1), auth: false })).json()).reference;
  refB = (await (await call("/api/register", { method: "POST", body: person(2), auth: false })).json()).reference;
});

describe("login", () => {
  it("rejects a wrong password and issues a token for the right one", async () => {
    expect((await call("/api/checkin/login", { method: "POST", body: { password: "x" }, auth: false })).status).toBe(401);
    const ok = await call("/api/checkin/login", { method: "POST", body: { password: "open sesame" }, auth: false });
    expect(ok.status).toBe(200);
    expect((await ok.json()).token).toMatch(/\./);
  });
});

describe("team routes", () => {
  it("need a token", async () => {
    for (const p of ["/api/checkin/registrations", "/api/checkin/stats", "/api/checkin/export.csv", "/api/checkin/backup.sqlite", `/api/checkin/lookup?reference=${refA}`]) {
      expect((await call(p, { auth: false })).status).toBe(401);
    }
    expect((await call("/api/checkin/sync", { method: "POST", body: { events: [] }, auth: false })).status).toBe(401);
  });
});

describe("sync", () => {
  it("applies, deduplicates and reports conflicts", async () => {
    const { results } = await sync([
      { eventId: "e1", action: "checkin", reference: refA, deviceAt: "2026-11-11T08:00:00Z" },
      { eventId: "e1", action: "checkin", reference: refA },
      { eventId: "e2", action: "checkin", reference: refA },
      { eventId: "e3", action: "undo", reference: refA },
      { eventId: "e4", action: "undo", reference: refA },
      { eventId: "e5", action: "checkin", reference: "RDX-NOPE1234" },
      { eventId: "e6", action: "note", reference: refA, detail: { text: "ID checked" } },
      { eventId: "e7", action: "explode", reference: refA },
    ]);
    expect(results.map((x) => x.outcome)).toEqual(["applied", "duplicate", "already", "applied", "noop", "unknown", "applied", "invalid"]);
    expect(results[0].record.checkedInAt).toBeTruthy();
    expect(results[2].by.device).toBe("Door 1");
    expect(results[3].record.checkedInAt).toBeNull();
    expect(results[6].record.notes).toContain("ID checked");
  });

  it("second device sees who was first", async () => {
    await sync([{ eventId: "a1", action: "checkin", reference: refB }], "Door 1");
    const { results } = await sync([{ eventId: "b1", action: "checkin", reference: refB }], "Door 2");
    expect(results[0].outcome).toBe("already");
    expect(results[0].by.device).toBe("Door 1");
  });
});

describe("registrations delta", () => {
  it("returns everything first, then only changes", async () => {
    const first = await (await call("/api/checkin/registrations")).json();
    expect(first.records.map((r) => r.reference).sort()).toEqual([refA, refB].sort());
    expect(first.serverTime).toBeTruthy();
    const none = await (await call(`/api/checkin/registrations?since=${encodeURIComponent(first.serverTime)}`)).json();
    expect(none.records).toEqual([]);
    expect(none.events).toEqual([]);
    await new Promise((r) => setTimeout(r, 5));
    await sync([{ eventId: "d1", action: "checkin", reference: refA }]);
    const delta = await (await call(`/api/checkin/registrations?since=${encodeURIComponent(first.serverTime)}`)).json();
    expect(delta.records.map((r) => r.reference)).toEqual([refA]);
    expect(delta.events.map((e) => e.eventId)).toEqual(["d1"]);
    expect(delta.events[0]).toMatchObject({ action: "checkin", device: "Door 1", reference: refA });
  });
});

describe("lookup, stats, export, backup", () => {
  it("looks a reference up", async () => {
    expect((await (await call(`/api/checkin/lookup?reference=${refA}`)).json()).record.fullName).toBe("Person 1");
    expect((await call("/api/checkin/lookup?reference=RDX-NOPE1234")).status).toBe(404);
    expect((await call("/api/checkin/lookup?reference=hello")).status).toBe(400);
  });
  it("computes stats", async () => {
    await sync([{ eventId: "s1", action: "checkin", reference: refA }]);
    const s = await (await call("/api/checkin/stats")).json();
    expect(s).toMatchObject({ registered: 2, checkedIn: 1 });
    expect(s.byStatus.Student).toEqual({ total: 1, checkedIn: 1 });
  });
  it("exports CSV and the database file", async () => {
    const csv = await call("/api/checkin/export.csv");
    expect(csv.headers.get("content-type")).toContain("text/csv");
    const lines = (await csv.text()).split("\r\n");
    expect(lines.length).toBe(3);
    expect(lines[0]).toContain("reference,fullName");
    const backup = await call("/api/checkin/backup.sqlite");
    expect(backup.headers.get("content-type")).toBe("application/octet-stream");
    const bytes = new Uint8Array(await backup.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 15))).toBe("SQLite format 3");
  });
});
