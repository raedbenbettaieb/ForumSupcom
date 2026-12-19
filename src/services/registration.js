// Registration from the visitor's side, built to survive a bad connection:
//
//   submitRegistration(form) -> { reference } | { pending: true }   (throws { message, fields })
//     Sends at once when possible. With no connection, the submission is kept in the
//     device's outbox and sent automatically later; the ticket then appears by itself.
//   getMyTicket() / onMyTicketChange(fn) / clearMyTicket()
//     The visitor's own submission and ticket, kept on the device (localStorage).
//   Team session: unlockCheckIn, hasCheckInSession, lockCheckIn, teamRequest, SessionExpired
//   ticketPayload(ref) / referenceFromPayload(text): what the QR code holds
import { NetworkError, request, setTeamToken, teamToken } from "./api.js";
import { createOutbox } from "./outbox.js";

const PREFIX = "REDIRECTION-2026:";
export const normaliseReference = (ref) => ref.trim().toUpperCase().replace(/\s+/g, "");
export const ticketPayload = (reference) => `${PREFIX}${reference}`;
// Accepts what the QR code holds, or a reference typed by hand.
export function referenceFromPayload(text) {
  const t = text.trim();
  if (t.startsWith(PREFIX)) return normaliseReference(t.slice(PREFIX.length));
  const compact = t.replace(/\s+/g, "").toUpperCase();
  if (/^RDX-?[A-Z0-9]{6,10}$/.test(compact)) return compact.replace(/^RDX(?!-)/, "RDX-");
  return null;
}

// ---------- My ticket (this device's own submission) ----------
const TICKET_KEY = "redirection-my-ticket";
const ticketListeners = new Set();
export const getMyTicket = () => { try { return JSON.parse(localStorage.getItem(TICKET_KEY) || "null"); } catch { return null; } };
const setMyTicket = (t) => {
  try { t ? localStorage.setItem(TICKET_KEY, JSON.stringify(t)) : localStorage.removeItem(TICKET_KEY); } catch { /* storage blocked */ }
  ticketListeners.forEach((fn) => fn(t));
};
export const clearMyTicket = () => setMyTicket(null);
export const onMyTicketChange = (fn) => { ticketListeners.add(fn); return () => ticketListeners.delete(fn); };

// ---------- Sending ----------
const attempted = new Set(); // submissionIds that have been sent at least once this session
async function sendRegistration(payload) {
  attempted.add(payload.submissionId);
  const { ok, data } = await request("/api/register", { method: "POST", body: payload });
  if (ok) return { ok: true, result: { reference: data.reference } };
  return { ok: false, error: data.error || "Registration didn't go through. Try again in a moment.", fields: data.errors };
}

const outbox = createOutbox({
  name: "visitor",
  send: (kind, items) => Promise.all(items.map(async (it) => ({ id: it.id, ...(await sendRegistration(it.payload)) }))),
  onSettled: (item, r) => {
    const t = getMyTicket();
    const { submissionId, submittedAt, ...form } = item.payload;
    // A submission whose ticket note was lost (the page closed at the wrong moment) still
    // gets its ticket, unless another one has taken its place on this device.
    if (!t) { if (r.ok) setMyTicket({ submissionId, form, reference: r.result.reference, status: "done", submittedAt }); return; }
    if (t.submissionId !== submissionId) return;
    setMyTicket(r.ok ? { ...t, reference: r.result.reference, status: "done" } : { ...t, status: "failed", error: r.error, fields: r.fields });
  },
});
outbox.start();
export const flushOutbox = () => outbox.retryNow();

export async function submitRegistration(form) {
  const submissionId = crypto.randomUUID();
  const payload = { ...form, submissionId, submittedAt: new Date().toISOString() };
  // Saved on the device BEFORE anything is sent: a reload, a dead connection or a request
  // that never answers cannot lose it; the outbox keeps trying until the server replies.
  let queued = true;
  try { await outbox.add("registration", payload); } catch { queued = false; }
  setMyTicket({ submissionId, form, reference: null, status: "pending" });

  if (!queued) {
    // No storage on this browser (private mode): one direct attempt, nothing to resume.
    let r;
    try { r = await sendRegistration(payload); } catch (err) {
      clearMyTicket();
      throw err instanceof NetworkError ? new Error("No connection. Check your network and try again.") : err;
    }
    if (r.ok) { setMyTicket({ submissionId, form, reference: r.result.reference, status: "done" }); return { reference: r.result.reference }; }
    clearMyTicket();
    throw Object.assign(new Error(r.error), { fields: r.fields });
  }

  await outbox.retryNow();
  const mine = () => { const t = getMyTicket(); return t?.submissionId === submissionId ? t : null; };
  // Queued while an earlier flush was ending, so never sent yet: go once more.
  if (mine()?.status === "pending" && !attempted.has(submissionId)) await outbox.retryNow();
  const t = mine();
  if (t?.status === "done") return { reference: t.reference };
  if (t?.status === "failed") { clearMyTicket(); throw Object.assign(new Error(t.error), { fields: t.fields }); }
  return { pending: true };
}

// The visitor gives up a submission that is still waiting to be sent (to fix a typo, or to
// register someone else): it leaves the queue, so it can no longer go out behind their back.
export async function cancelMyRegistration() {
  const t = getMyTicket();
  clearMyTicket();
  if (t?.status === "pending") {
    try { await outbox.removeWhere((it) => it.payload.submissionId === t.submissionId); } catch { /* no storage: nothing was queued */ }
  }
}

// ---------- Team session (check-in page) ----------
export class SessionExpired extends Error {}
export const hasCheckInSession = () => Boolean(teamToken());
export const lockCheckIn = () => setTeamToken(null);

export async function unlockCheckIn(password) {
  const { ok, data } = await request("/api/checkin/login", { method: "POST", body: { password }, definitive429: true });
  if (!ok) throw new Error(data.error || "Couldn't unlock. Try again.");
  setTeamToken(data.token);
}

// A request with the team token; an expired session locks the page again.
export async function teamRequest(path, opts = {}) {
  const sentWith = teamToken();
  const r = await request(path, { ...opts, team: true });
  if (r.status === 401) {
    // Only this token is dead: an answer to a request sent before a fresh unlock must not
    // throw the new session away.
    if (teamToken() === sentWith) lockCheckIn();
    throw new SessionExpired(r.data.error || "Your check-in session has expired. Unlock the page again.");
  }
  return r;
}
