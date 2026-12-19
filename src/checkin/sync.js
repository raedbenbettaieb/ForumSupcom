// Keeps a panel's store in step with the server, both ways, and never loses a door action:
//   pull()                        changes since the last sync -> store
//   enqueue(action, ref, detail)  a door action: applied locally now, sent through the outbox
//   registerAtDesk(form, opts)    a walk-in: local record + reference now, sent later if needed
//   state() / subscribe(fn)       { online, pending, flushing, lastSync, lastError, locked, log }
//   start() / stop() / retryNow() / unlock()
import { createOutbox } from "../services/outbox.js";
import { NetworkError } from "../services/api.js";
import { SessionExpired, teamRequest } from "../services/registration.js";
import { newReference } from "../../shared/reference.js";
import { cleanRegistration } from "../../shared/registrationRules.js";

const LOG_MAX = 300;
const clock = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "?");

export function createPanelSync({ store, deviceName, name = "panel", request = teamRequest }) {
  const listeners = new Set();
  const state = {
    online: typeof navigator === "undefined" ? true : navigator.onLine,
    pending: 0, flushing: false, lastSync: store.lastSync(), lastError: null, locked: false, log: [],
  };
  const emit = () => listeners.forEach((fn) => fn({ ...state }));
  const set = (patch) => { Object.assign(state, patch); emit(); };
  const log = (text, kind = "info") => { state.log = [{ at: new Date().toISOString(), text, kind }, ...state.log].slice(0, LOG_MAX); emit(); };
  const nameOf = (record, fallback) => record?.fullName || fallback;

  // ---- outbox: door events and desk registrations ----
  async function send(kind, items) {
    try {
      let out;
      if (kind === "event") {
        // An action queued on a desk record the server has since joined to an earlier
        // ticket goes to that ticket.
        const events = items.map((i) => ({ ...i.payload, reference: store.resolve(i.payload.reference) }));
        const r = await request("/api/checkin/sync", { method: "POST", body: { device: deviceName, events } });
        // Verdicts for single events only come inside a 200. Anything else (a proxy error
        // page, a deploy in progress) says nothing about them: keep them and try again.
        if (!r.ok || !Array.isArray(r.data.results)) throw new NetworkError(r.data.error || `The server answered ${r.status}.`);
        out = items.map((i) => {
          const res = r.data.results.find((x) => x.eventId === i.payload.eventId) || { outcome: "invalid" };
          return { id: i.id, ok: true, result: { ...res, serverAt: r.data.serverTime } };
        });
      } else {
        out = await Promise.all(items.map(async (i) => {
          const r = await request("/api/register", { method: "POST", body: i.payload });
          return r.ok ? { id: i.id, ok: true, result: r.data } : { id: i.id, ok: false, error: r.data.error || "Refused.", fields: r.data.errors };
        }));
      }
      set({ online: true });
      return out;
    } catch (err) {
      if (err instanceof SessionExpired) { set({ locked: true }); throw new NetworkError("Session expired: unlock the page to keep sending."); }
      if (err instanceof NetworkError) set({ online: false });
      throw err;
    }
  }

  async function onSettled(item, r) {
    if (item.kind === "event") {
      const p = item.payload;
      const { outcome, record, by, serverAt } = r.ok ? r.result : { outcome: "invalid" };
      await store.settleEvent(p.eventId, { outcome, serverAt: serverAt || new Date().toISOString(), record: record || undefined, by: by || null });
      const who = nameOf(record, p.reference);
      if (outcome === "already") log(`${who}: already checked in by ${by?.device || "another device"} at ${clock(by?.at)}.`, "warn");
      else if (outcome === "unknown") log(`${p.reference}: not found on the server, this device's action was kept in the log only.`, "error");
      else if (outcome === "invalid") log(`${p.reference}: the server did not accept this action (${r.error || "invalid"}).`, "error");
      else if (outcome === "noop") log(`${who}: nothing to undo on the server.`, "info");
      return; // plain successes already show as events in the log
    }
    // Desk registration.
    const localRef = item.payload.reference;
    const local = store.get(localRef);
    if (!r.ok) {
      log(`Desk registration of ${item.payload.fullName} was refused: ${r.error}`, "error");
      if (local) await store.upsert([{ ...local, syncError: r.error }]);
      return;
    }
    const { reference, record, merged } = r.result;
    if (reference !== localRef) await store.remove(localRef, reference);
    await store.upsert([record]);
    for (const suffix of ["desk", "checkin"]) await store.settleEvent(`${item.payload.submissionId}:${suffix}`, { outcome: merged ? "merged" : "applied", serverAt: record.updatedAt, record });
    if (merged) log(`${record.fullName} was already registered (${reference}); the desk entry was joined to that ticket.`, "warn");
    else log(`${record.fullName} registered at the desk (${reference}).`, "ok");
  }

  const outbox = createOutbox({ name: `${name}-outbox`, send, onSettled });
  outbox.subscribe(({ pending, flushing, lastError }) => set({ pending, flushing, lastError: lastError ?? state.lastError }));

  // ---- pull ----
  let pulling = null;
  function pull() {
    if (pulling) return pulling;
    pulling = (async () => {
      try {
        // Ask again for the last few seconds before the previous sync: a change saved in
        // the same instant the server answered would otherwise never be fetched.
        const last = store.lastSync();
        const since = last ? new Date(Date.parse(last) - 5000).toISOString() : null;
        const r = await request(`/api/checkin/registrations${since ? `?since=${encodeURIComponent(since)}` : ""}`);
        if (!r.ok) throw new Error(r.data.error || "The server refused the sync.");
        await store.upsert(r.data.records);
        await store.addEvents(r.data.events);
        await store.setLastSync(r.data.serverTime);
        set({ online: true, lastSync: r.data.serverTime, lastError: null });
        return { added: r.data.records.length };
      } catch (err) {
        if (err instanceof SessionExpired) set({ locked: true });
        else if (err instanceof NetworkError) set({ online: false, lastError: err.message });
        else set({ lastError: err.message });
        return { added: 0 };
      } finally {
        pulling = null;
      }
    })();
    return pulling;
  }

  // ---- actions ----
  async function enqueue(action, reference, detail = null) {
    const event = { eventId: crypto.randomUUID(), reference, action, device: deviceName, deviceAt: new Date().toISOString(), detail };
    const record = await store.applyLocal(event);
    await outbox.add("event", event);
    return record;
  }

  async function registerAtDesk(form, { checkIn = true } = {}) {
    const clean = cleanRegistration({ ...form, consent: true });
    const submissionId = crypto.randomUUID();
    const reference = newReference();
    const at = new Date().toISOString();
    await store.upsert([{
      ...clean, lunch: clean.lunch ? "yes" : "no", reference, submissionId, source: "desk", notes: null,
      registeredAt: at, checkedInAt: null, updatedAt: at, pending: true,
    }]);
    await store.applyLocal({ eventId: `${submissionId}:desk`, reference, action: "desk_register", device: deviceName, deviceAt: at, detail: null });
    let record = store.get(reference);
    if (checkIn) record = await store.applyLocal({ eventId: `${submissionId}:checkin`, reference, action: "checkin", device: deviceName, deviceAt: at, detail: null });
    await outbox.add("registration", { ...form, consent: true, submissionId, desk: true, checkIn, reference, device: deviceName });
    return record;
  }

  // A door action is written to the store, then to the outbox. If the page died between
  // the two, the action shows here as "sending" but nothing would send it: queue it again
  // (the server ignores an event it already has).
  async function requeueOrphans() {
    try {
      await store.ready;
      const queued = new Set((await outbox.pending()).filter((i) => i.kind === "event").map((i) => i.payload.eventId));
      for (const e of store.events({ limit: Infinity })) {
        if (!e.pending || queued.has(e.eventId) || /:(desk|checkin)$/.test(e.eventId)) continue; // those two travel with their registration
        await outbox.add("event", { eventId: e.eventId, reference: e.reference, action: e.action, device: e.device, deviceAt: e.deviceAt, detail: e.detail ?? null });
      }
    } catch (err) { console.error("could not re-queue pending actions", err); }
  }

  // ---- lifecycle ----
  let interval = null;
  const onOnline = () => { set({ online: true }); pull(); outbox.retryNow(); };
  return {
    pull, enqueue, registerAtDesk,
    flush: () => outbox.flush(),
    retryNow() { outbox.retryNow(); pull(); },
    unlock() { set({ locked: false }); outbox.retryNow(); pull(); },
    state: () => ({ ...state }),
    subscribe(fn) { listeners.add(fn); fn({ ...state }); return () => listeners.delete(fn); },
    start() {
      outbox.start();
      requeueOrphans();
      pull();
      interval = setInterval(pull, 30_000);
      if (typeof window !== "undefined") window.addEventListener("online", onOnline);
    },
    stop() {
      clearInterval(interval);
      outbox.destroy();
      if (typeof window !== "undefined") window.removeEventListener("online", onOnline);
    },
  };
}
