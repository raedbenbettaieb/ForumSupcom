// The entrance team's API (all but login need the team token):
//   POST /api/checkin/login { password }            -> { token }
//   GET  /api/checkin/registrations?since=ISO        -> { records, events, serverTime }  (offline snapshot)
//   POST /api/checkin/sync { device, events[] }      -> { results: [{ eventId, outcome, record, by }], serverTime }
//   GET  /api/checkin/lookup?reference=RDX-…         -> { record } | 404
//   GET  /api/checkin/stats                          -> figures (see shared/stats.js)
//   GET  /api/checkin/export.csv, /api/checkin/backup.sqlite -> files
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readFile, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { REFERENCE_RE, nowIso, toRecord, transaction } from "../db.js";
import { checkinConfigured, issueToken, passwordMatches, requireTeam } from "../auth.js";
import { fail, json, readJson } from "../http.js";
import { recordEvent } from "../events.js";
import { computeStats } from "../../shared/stats.js";
import { toCsv } from "../../shared/csv.js";
import { plainText } from "../../shared/registrationRules.js";
import { clientIp, rateLimiter } from "../security.js";

const ACTIONS = new Set(["checkin", "undo", "note", "duplicate_entry"]);
const eventOut = (e) => ({
  eventId: e.event_id, reference: e.reference, action: e.action, device: e.device,
  deviceAt: e.device_at, serverAt: e.server_at, detail: e.detail ? JSON.parse(e.detail) : null,
});
const file = (body, type, name) => new Response(body, {
  headers: { "content-type": type, "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" },
});

export function checkinRoutes(app, { db, env, sheet }) {
  // Wrong passwords are counted: 8 per address and 60 overall in ten minutes, then the
  // door stays shut for a while. Correct logins are never slowed down or counted.
  const wrongPerIp = rateLimiter({ windowMs: 10 * 60_000, max: 8 });
  const wrongOverall = rateLimiter({ windowMs: 10 * 60_000, max: 60 });

  app.post("/api/checkin/login", async (c) => {
    if (!checkinConfigured(env)) return fail(500, "Check-in isn't configured on the server.");
    const ip = clientIp(c, env);
    const wait = Math.max(wrongPerIp.blocked(ip), wrongOverall.blocked("all"));
    if (wait) return fail(429, `Too many wrong passwords. Try again in ${Math.ceil(wait / 60)} min.`, {}, { "retry-after": String(wait) });
    let body;
    try {
      body = await readJson(c.req.raw, 1_000);
    } catch (err) {
      return fail(err.status || 400, err.message);
    }
    if (!passwordMatches(body.password, env)) {
      wrongPerIp.hit(ip); wrongOverall.hit("all");
      await new Promise((resolve) => setTimeout(resolve, Number(env.LOGIN_DELAY_MS ?? 600))); // slow down guessing
      return fail(401, "That password isn't right. Check with the team lead.");
    }
    return json({ token: issueToken(env) });
  });

  const team = (handler) => async (c) => requireTeam(c, env) || handler(c);

  app.get("/api/checkin/registrations", team((c) => {
    const since = c.req.query("since") || "";
    const serverTime = nowIso();
    const records = db.prepare("SELECT * FROM registrations WHERE updated_at > ? ORDER BY updated_at").all(since).map(toRecord);
    const events = db.prepare("SELECT * FROM checkin_events WHERE server_at > ? ORDER BY id").all(since).map(eventOut);
    return json({ records, events, serverTime });
  }));

  app.post("/api/checkin/sync", team(async (c) => {
    let body;
    try {
      body = await readJson(c.req.raw, 200_000);
    } catch (err) {
      return fail(err.status || 400, err.message);
    }
    const device = plainText(body.device, 60) || "unknown";
    const events = Array.isArray(body.events) ? body.events.slice(0, 200) : [];
    let applied = false;
    const results = events.map((e) => {
      const reference = String(e.reference || "").trim().toUpperCase();
      const valid = ACTIONS.has(e.action) && REFERENCE_RE.test(reference) && typeof e.eventId === "string" && e.eventId.length >= 1 && e.eventId.length <= 80;
      if (!valid) return { eventId: e.eventId ?? null, outcome: "invalid" };
      const detail = e.detail && typeof e.detail === "object" && plainText(e.detail.text) ? { text: plainText(e.detail.text, 500) } : null;
      const out = transaction(db, () => recordEvent(db, {
        eventId: e.eventId, reference, action: e.action, device,
        deviceAt: e.deviceAt ? String(e.deviceAt).slice(0, 40) : null, detail,
      }));
      if (out.outcome === "applied") applied = true;
      return { eventId: e.eventId, ...out };
    });
    if (applied) sheet.schedule();
    return json({ results, serverTime: nowIso() });
  }));

  app.get("/api/checkin/lookup", team((c) => {
    const reference = (c.req.query("reference") || "").trim().toUpperCase();
    if (!REFERENCE_RE.test(reference)) return fail(400, "That isn't a ticket reference.");
    const row = db.prepare("SELECT * FROM registrations WHERE reference = ?").get(reference);
    return row ? json({ record: toRecord(row) }) : fail(404, "Not registered.");
  }));

  app.get("/api/checkin/stats", team(() => json(computeStats(db.prepare("SELECT * FROM registrations").all().map(toRecord)))));

  app.get("/api/checkin/export.csv", team(() => {
    const rows = db.prepare("SELECT * FROM registrations ORDER BY registered_at").all().map(toRecord);
    return file("﻿" + toCsv(rows), "text/csv; charset=utf-8", `redirection-registrations-${nowIso().slice(0, 10)}.csv`);
  }));

  // A consistent copy of the live database (VACUUM INTO), streamed as a download.
  app.get("/api/checkin/backup.sqlite", team(async () => {
    const path = join(tmpdir(), `redirection-${randomUUID()}.sqlite`);
    db.exec(`VACUUM INTO '${path.replace(/'/g, "''")}'`);
    try {
      return file(await readFile(path), "application/octet-stream", `redirection-${nowIso().replace(/[:.]/g, "-")}.sqlite`);
    } finally {
      unlink(path).catch(() => {});
    }
  }));
}
