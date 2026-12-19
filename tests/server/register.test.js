import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../../server/app.js";
import { openDb } from "../../server/db.js";
import { issueToken } from "../../server/auth.js";

const env = { CHECKIN_PASSWORD_SHA256: "00", CHECKIN_TOKEN_SECRET: "s" };
const body = {
  fullName: "Amel Ben Salah", email: "Amel@Example.com", phone: "22345678", status: "Student", organisation: "SUP'COM",
  level: "Master", sessions: ["Workshops"], consent: true, submissionId: "sub-00000001",
};
let app, db, scheduled;
const post = (b, headers = {}) => app.request("/api/register", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(b) });
const team = () => ({ authorization: `Bearer ${issueToken(env)}` });

beforeEach(() => {
  db = openDb(":memory:");
  scheduled = 0;
  app = createApp({ db, env, sheet: { schedule() { scheduled++; } } });
});

describe("POST /api/register", () => {
  it("creates once and repeats idempotently", async () => {
    const a = await post(body);
    expect(a.status).toBe(201);
    const { reference, record } = await a.json();
    expect(reference).toMatch(/^RDX-/);
    expect(record.email).toBe("amel@example.com");
    const b = await post(body);
    expect(b.status).toBe(200);
    expect((await b.json()).reference).toBe(reference);
    expect(db.prepare("SELECT count(*) AS n FROM registrations").get().n).toBe(1);
    expect(scheduled).toBe(1);
  });

  it("rejects a second web registration with the same email", async () => {
    await post(body);
    const r = await post({ ...body, submissionId: "sub-00000002" });
    expect(r.status).toBe(409);
  });

  it("validates and reports the fields", async () => {
    const r = await post({ ...body, email: "x" });
    expect(r.status).toBe(422);
    expect((await r.json()).errors.email).toBeTruthy();
  });

  it("desk: optional email, proposed reference, immediate check-in", async () => {
    const r = await post({ ...body, email: "", submissionId: "desk-0000001", desk: true, checkIn: true, reference: "RDX-WALKIN01", device: "Door 1" }, team());
    expect(r.status).toBe(201);
    const j = await r.json();
    expect(j.reference).toBe("RDX-WALKIN01");
    expect(j.record.checkedInAt).toBeTruthy();
    expect(j.record.source).toBe("desk");
    expect(j.record.email).toBeNull();
    expect(db.prepare("SELECT action, device FROM checkin_events ORDER BY id").all()).toEqual([{ action: "desk_register", device: "Door 1" }, { action: "checkin", device: "Door 1" }]);
  });

  it("desk: a taken proposed reference is replaced", async () => {
    await post({ ...body, email: "", submissionId: "desk-0000001", desk: true, reference: "RDX-WALKIN01" }, team());
    const r = await post({ ...body, email: "", submissionId: "desk-0000002", desk: true, reference: "RDX-WALKIN01" }, team());
    expect(r.status).toBe(201);
    expect((await r.json()).reference).not.toBe("RDX-WALKIN01");
  });

  it("desk: same email merges into the existing person and checks them in", async () => {
    await post(body);
    const r = await post({ ...body, submissionId: "desk-0000003", desk: true, checkIn: true, device: "Door 1" }, team());
    expect(r.status).toBe(200);
    const j = await r.json();
    expect(j.merged).toBe(true);
    expect(j.record.checkedInAt).toBeTruthy();
    expect(db.prepare("SELECT count(*) AS n FROM registrations").get().n).toBe(1);
  });

  it("rejects bodies that are not JSON", async () => {
    const r = await app.request("/api/register", { method: "POST", body: "nope" });
    expect(r.status).toBe(400);
  });

  it("answers 401 to a desk registration without a valid team session, and saves nothing", async () => {
    const r = await post({ ...body, email: "", desk: true, checkIn: true, submissionId: "sub-desk-0001" });
    expect(r.status).toBe(401);
    const stale = await post({ ...body, desk: true, submissionId: "sub-desk-0002" }, { authorization: "Bearer null" });
    expect(stale.status).toBe(401);
    expect(db.prepare("SELECT count(*) AS n FROM registrations").get().n).toBe(0);
  });
});
