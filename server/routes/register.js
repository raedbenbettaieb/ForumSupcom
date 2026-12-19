// POST /api/register
//   web:  201 { reference, record } | 200 same submissionId again | 409 email taken | 422 { errors }
//   desk (team token + desk: true): email optional, may propose a reference (offline panel),
//         checkIn: true checks the person in at once; an email already registered merges
//         into that person (200 { merged: true }) instead of failing.
import { randomUUID } from "node:crypto";
import { REFERENCE_RE, newReference, nowIso, toRecord, transaction } from "../db.js";
import { fail, json, readJson } from "../http.js";
import { teamFromRequest } from "../auth.js";
import { recordEvent } from "../events.js";
import { clientIp, rateLimiter } from "../security.js";
import { cleanRegistration, plainText, validateRegistration } from "../../shared/registrationRules.js";

const ID_RE = /^[A-Za-z0-9_:-]{8,64}$/;
const EMAIL_TAKEN = "This email is already registered. Use your earlier ticket, or register with another email.";

// The public form. A whole campus registers through one Wi-Fi address, sometimes a full
// amphitheatre within a few minutes, so the limits are far above any real crowd (one per
// second from one address, sustained) and only stop a script from filling the database.
// The team's desk registrations are not limited.
const BUSY = "Too many registrations from this connection right now. Try again in a few minutes.";

export function registerRoute(app, { db, env, sheet }) {
  const perIp = rateLimiter({ windowMs: 10 * 60_000, max: 600 });
  const perIpDay = rateLimiter({ windowMs: 24 * 3600_000, max: 6000 });
  const everyone = rateLimiter({ windowMs: 10 * 60_000, max: 3000 });

  app.post("/api/register", async (c) => {
    const isTeam = teamFromRequest(c.req.raw, env);
    const ip = clientIp(c, env);
    if (!isTeam) {
      const wait = Math.max(perIp.blocked(ip), perIpDay.blocked(ip), everyone.blocked("all"));
      if (wait) return fail(429, BUSY, {}, { "retry-after": String(wait) });
      perIp.hit(ip); perIpDay.hit(ip); everyone.hit("all");
    }
    let body;
    try {
      body = await readJson(c.req.raw, 8_000);
    } catch (err) {
      return fail(err.status || 400, err.message);
    }
    // A desk registration whose session has expired must not slip in as a public one (it
    // would lose its check-in, or be refused for having no email): the panel is told to
    // unlock again and keeps the entry queued meanwhile.
    if (body.desk === true && !isTeam) return fail(401, "Your check-in session has expired. Unlock the page again.");
    const desk = body.desk === true;
    const device = desk ? plainText(body.device, 60) || "desk" : "web";
    const errors = validateRegistration(body, { desk });
    if (Object.keys(errors).length) return fail(422, "Some answers need fixing.", { errors });
    const r = cleanRegistration(body);
    const submissionId = ID_RE.test(String(body.submissionId)) ? body.submissionId : randomUUID();
    const wantCheckIn = desk && body.checkIn === true;

    const result = transaction(db, () => {
      const same = db.prepare("SELECT * FROM registrations WHERE submission_id = ?").get(submissionId);
      if (same) return { status: 200, body: { reference: same.reference, record: toRecord(same) } };

      if (r.email) {
        const byEmail = db.prepare("SELECT * FROM registrations WHERE email = ?").get(r.email);
        if (byEmail && !desk) return { status: 409, body: { error: EMAIL_TAKEN } };
        if (byEmail) {
          let record = toRecord(byEmail);
          if (wantCheckIn) record = recordEvent(db, { eventId: `${submissionId}:checkin`, reference: record.reference, action: "checkin", device, detail: { merged: true } }).record;
          return { status: 200, body: { reference: record.reference, record, merged: true } };
        }
      }

      let reference = desk && REFERENCE_RE.test(String(body.reference || "")) ? body.reference : newReference();
      while (db.prepare("SELECT 1 FROM registrations WHERE reference = ?").get(reference)) reference = newReference();
      const at = nowIso();
      db.prepare(
        `INSERT INTO registrations (reference, submission_id, full_name, email, phone, status, organisation, level, role, interests, sessions, lunch, consent, source, registered_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(reference, submissionId, r.fullName, r.email, r.phone, r.status, r.organisation, r.level, r.role,
        JSON.stringify(r.interests), JSON.stringify(r.sessions), r.lunch ? 1 : 0, r.consent ? 1 : 0, desk ? "desk" : "web", at, at);
      let record = toRecord(db.prepare("SELECT * FROM registrations WHERE reference = ?").get(reference));
      if (desk) {
        recordEvent(db, { eventId: `${submissionId}:desk`, reference, action: "desk_register", device });
        if (wantCheckIn) record = recordEvent(db, { eventId: `${submissionId}:checkin`, reference, action: "checkin", device }).record;
      }
      return { status: 201, body: { reference, record } };
    });

    if (result.status === 201 || result.body.merged) sheet.schedule(); // something changed
    return json(result.body, result.status);
  });
}
