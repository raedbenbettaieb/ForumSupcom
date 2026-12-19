import { beforeEach, describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { createApp } from "../../server/app.js";
import { openDb } from "../../server/db.js";
import { issueToken } from "../../server/auth.js";
import { clientIp, rateLimiter } from "../../server/security.js";
import { readJson } from "../../server/http.js";
import { toCsv } from "../../shared/csv.js";

const env = { CHECKIN_PASSWORD_SHA256: createHash("sha256").update("open sesame").digest("hex"), CHECKIN_TOKEN_SECRET: "s", LOGIN_DELAY_MS: "0", TRUST_PROXY: "1" };
const person = (n, extra = {}) => ({
  fullName: `Person ${n}`, email: `p${n}@example.com`, phone: "22345678", status: "Professional",
  organisation: "ACME", sessions: ["Workshops"], consent: true, submissionId: `sub-${String(n).padStart(8, "0")}`, ...extra,
});
let app, db;
const post = (path, body, headers = {}) => app.request(path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
const login = (password, ip = "9.9.9.9") => post("/api/checkin/login", { password }, { "x-real-ip": ip });

beforeEach(() => {
  db = openDb(":memory:");
  app = createApp({ db, env, sheet: { schedule() {} } });
});

describe("rateLimiter", () => {
  it("blocks after max hits and frees up when the window has passed", () => {
    let t = 1_000_000;
    const limit = rateLimiter({ windowMs: 60_000, max: 3, now: () => t });
    for (let i = 0; i < 3; i++) { expect(limit.blocked("a")).toBe(0); limit.hit("a"); }
    expect(limit.blocked("a")).toBe(60);
    expect(limit.blocked("b")).toBe(0);
    t += 60_001;
    expect(limit.blocked("a")).toBe(0);
    limit.stop();
  });
});

describe("clientIp", () => {
  const ctx = (headers, remote = "10.0.0.1") => ({ req: { header: (n) => headers[n] }, env: { incoming: { socket: { remoteAddress: remote } } } });
  it("trusts the proxy's header only when told to", () => {
    expect(clientIp(ctx({ "x-real-ip": "1.2.3.4" }), { TRUST_PROXY: "1" })).toBe("1.2.3.4");
    expect(clientIp(ctx({ "x-real-ip": "1.2.3.4" }), {})).toBe("10.0.0.1");
    expect(clientIp(ctx({ "x-forwarded-for": "6.6.6.6, 1.2.3.4" }), { TRUST_PROXY: "1" })).toBe("1.2.3.4");
  });
});

describe("login guessing", () => {
  it("locks an address out after 8 wrong passwords, without touching other addresses", async () => {
    for (let i = 0; i < 8; i++) expect((await login("wrong")).status).toBe(401);
    const locked = await login("open sesame");
    expect(locked.status).toBe(429);
    expect(Number(locked.headers.get("retry-after"))).toBeGreaterThan(0);
    expect((await login("open sesame", "8.8.8.8")).status).toBe(200);
  });
  it("never counts correct logins", async () => {
    for (let i = 0; i < 20; i++) expect((await login("open sesame")).status).toBe(200);
  });
});

describe("registration flood", () => {
  it("answers 429 past 600 public registrations from one address in ten minutes; the team's desk is exempt", async () => {
    let last;
    for (let n = 1; n <= 601; n++) last = await post("/api/register", person(n), { "x-real-ip": "5.5.5.5" });
    expect(last.status).toBe(429);
    expect(db.prepare("SELECT count(*) AS n FROM registrations").get().n).toBe(600);
    expect((await post("/api/register", person(9000), { "x-real-ip": "7.7.7.7" })).status).toBe(201);
    const desk = await post("/api/register", { ...person(9001), desk: true }, { "x-real-ip": "5.5.5.5", authorization: `Bearer ${issueToken(env)}` });
    expect(desk.status).toBe(201);
  });
});

describe("spreadsheet formulas", () => {
  it("stores names without a formula start and refuses such an email", async () => {
    const r = await post("/api/register", person(1, { fullName: "=HYPERLINK(\"http://x\")", organisation: "@SUM(A1)", role: "+cmd" }));
    expect(r.status).toBe(201);
    const { record } = await r.json();
    expect(record.fullName).toBe("HYPERLINK(\"http://x\")");
    expect(record.organisation).toBe("SUM(A1)");
    expect(record.role).toBe("cmd");
    expect((await post("/api/register", person(2, { email: "=a@b.co" }))).status).toBe(422);
  });
  it("neutralises formulas in the CSV but leaves phone numbers alone", () => {
    const csv = toCsv([{ reference: "RDX-AAAAAAAA", fullName: "=1+1", phone: "+216 22 345 678", notes: "-2+3", interests: [], sessions: [] }]);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain("+216 22 345 678");
    expect(csv).not.toContain("'+216");
    expect(csv).toContain("'-2+3");
  });
});

describe("responses", () => {
  it("carry the security headers", async () => {
    const r = await app.request("/api/health");
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ ok: true });
    expect(r.headers.get("content-security-policy")).toContain("default-src 'self'");
    expect(r.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(r.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("readJson", () => {
  const req = (body, headers = {}) => new Request("http://x/", { method: "POST", body, headers });
  it("refuses a body over the limit, declared or not", async () => {
    await expect(readJson(req("x".repeat(50), { "content-length": "50" }), 10)).rejects.toMatchObject({ status: 413 });
    const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode("x".repeat(50))); c.close(); } });
    await expect(readJson(new Request("http://x/", { method: "POST", body: stream, duplex: "half" }), 10)).rejects.toMatchObject({ status: 413 });
  });
  it("parses JSON and rejects nonsense", async () => {
    expect(await readJson(req('{"a":"é"}'))).toEqual({ a: "é" });
    expect(await readJson(req(""))).toEqual({});
    await expect(readJson(req("{nope"))).rejects.toMatchObject({ status: 400 });
  });
});
