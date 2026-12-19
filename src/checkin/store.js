// The panel's own copy of every registration and door event, kept in IndexedDB so the
// entrance keeps working with no network. Server records are the base; events made on
// this device and not yet confirmed are layered on top until the server answers.
//
//   const store = createStore(); await store.ready;
//   store.all() / store.get(ref) / store.search(q, { filter, sort, limit }) / store.stats()
//   await store.upsert(records)          server records (pending local events stay applied)
//   await store.applyLocal(event)        a door action made here: shown at once, marked pending
//   await store.settleEvent(id, answer)  the server's answer for it
//   await store.addEvents(events)        events from the server (other devices)
//   store.events({ limit }) / store.eventsFor(ref) / store.lastSync() / await store.setLastSync(iso)
//   await store.remove(ref, movedTo)     a local desk record the server joined to another ticket
//   store.subscribe(fn)                  called after every change (for React)
import { matches } from "../../shared/search.js";
import { computeStats } from "../../shared/stats.js";
import { applyEvent } from "../../shared/checkinState.js";

const openDb = (name) => new Promise((resolve, reject) => {
  const req = indexedDB.open(`redirection-panel-${name}`, 1);
  req.onupgradeneeded = () => {
    const db = req.result;
    db.createObjectStore("registrations", { keyPath: "reference" });
    db.createObjectStore("events", { keyPath: "eventId" });
    db.createObjectStore("meta", { keyPath: "key" });
  };
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
const run = (db, store, mode, op) => new Promise((resolve, reject) => {
  const t = db.transaction(store, mode);
  const req = op(t.objectStore(store));
  t.oncomplete = () => resolve(req?.result);
  t.onerror = () => reject(t.error);
  t.onabort = () => reject(t.error);
});

const byTime = (e) => e.serverAt || e.deviceAt || "";
const FILTERS = {
  all: () => true,
  in: (r) => Boolean(r.checkedInAt),
  out: (r) => !r.checkedInAt,
  desk: (r) => r.source === "desk",
};

export function createStore({ name = "panel" } = {}) {
  const dbp = openDb(name);
  const regs = new Map();   // reference -> base record (as the server knows it, or a local desk record)
  const evs = new Map();    // eventId -> event (pending: true until the server confirmed it)
  const aliases = new Map(); // local desk reference -> the ticket the server joined it to
  let lastSync = null;
  const listeners = new Set();
  const notify = () => listeners.forEach((fn) => fn());

  const ready = (async () => {
    const db = await dbp;
    for (const r of (await run(db, "registrations", "readonly", (s) => s.getAll())) || []) regs.set(r.reference, r);
    for (const e of (await run(db, "events", "readonly", (s) => s.getAll())) || []) evs.set(e.eventId, e);
    lastSync = (await run(db, "meta", "readonly", (s) => s.get("lastSync")))?.value ?? null;
    for (const [from, to] of (await run(db, "meta", "readonly", (s) => s.get("aliases")))?.value ?? []) aliases.set(from, to);
  })();
  const resolve = (reference) => aliases.get(reference) ?? reference;

  // What the team sees: the base record with this device's unconfirmed events applied.
  const view = (base) => {
    let r = base;
    for (const e of [...evs.values()].filter((e) => e.pending && e.reference === base.reference).sort((a, b) => byTime(a).localeCompare(byTime(b)))) {
      r = applyEvent(r, { action: e.action, at: e.deviceAt, device: e.device, detail: e.detail });
    }
    return r;
  };
  const all = () => [...regs.values()].map(view).sort((a, b) => String(b.registeredAt).localeCompare(String(a.registeredAt)));

  return {
    ready,
    all,
    resolve,
    get(reference) { const base = regs.get(resolve(reference)); return base ? view(base) : undefined; },
    search(query, { filter = "all", sort = "newest", limit } = {}) {
      const keep = FILTERS[filter] || FILTERS.all;
      let list = all().filter((r) => keep(r) && matches(r, query));
      if (sort === "name") list.sort((a, b) => a.fullName.localeCompare(b.fullName));
      if (limit) list = list.slice(0, limit);
      return list;
    },
    stats() { return computeStats(all()); },
    events({ limit = 300 } = {}) { return [...evs.values()].sort((a, b) => byTime(b).localeCompare(byTime(a))).slice(0, limit); },
    // Every event of one person, newest first (not capped like the log).
    eventsFor(reference) {
      const ref = resolve(reference);
      return [...evs.values()].filter((e) => resolve(e.reference) === ref).sort((a, b) => byTime(b).localeCompare(byTime(a)));
    },
    lastSync() { return lastSync; },
    async setLastSync(iso) { lastSync = iso; await run(await dbp, "meta", "readwrite", (s) => s.put({ key: "lastSync", value: iso })); notify(); },

    async upsert(records) {
      if (!records.length) return;
      const db = await dbp;
      // An answer that left the server before a newer one we already hold must not undo it
      // (a pull racing a sync). Local desk records (pending) always give way to the server's.
      const newer = records.filter((r) => {
        const cur = regs.get(r.reference);
        return !cur || cur.pending || !cur.updatedAt || !r.updatedAt || r.updatedAt >= cur.updatedAt;
      });
      if (!newer.length) return;
      await run(db, "registrations", "readwrite", (s) => { newer.forEach((r) => { regs.set(r.reference, r); s.put(r); }); });
      notify();
    },
    async remove(reference, movedTo = null) {
      regs.delete(reference);
      const db = await dbp;
      await run(db, "registrations", "readwrite", (s) => s.delete(reference));
      if (movedTo && movedTo !== reference) {
        aliases.set(reference, movedTo);
        await run(db, "meta", "readwrite", (s) => s.put({ key: "aliases", value: [...aliases] }));
      }
      notify();
    },
    async applyLocal(event) {
      const base = regs.get(event.reference);
      if (!base) throw new Error(`Unknown reference ${event.reference}`);
      const stored = { ...event, pending: true, serverAt: null };
      evs.set(event.eventId, stored);
      await run(await dbp, "events", "readwrite", (s) => s.put(stored));
      notify();
      return view(base);
    },
    async settleEvent(eventId, { outcome, serverAt = null, record, by = null }) {
      const e = evs.get(eventId);
      const db = await dbp;
      if (e) {
        const settled = { ...e, pending: false, serverAt, outcome, by };
        evs.set(eventId, settled);
        await run(db, "events", "readwrite", (s) => s.put(settled));
      }
      if (record) {
        regs.set(record.reference, record);
        await run(db, "registrations", "readwrite", (s) => s.put(record));
      }
      notify();
    },
    async addEvents(events) {
      if (!events.length) return;
      const db = await dbp;
      await run(db, "events", "readwrite", (s) => {
        events.forEach((e) => {
          const local = evs.get(e.eventId);
          const merged = { ...e, pending: false, outcome: e.detail?.outcome ?? local?.outcome ?? null, by: local?.by ?? null };
          evs.set(e.eventId, merged);
          s.put(merged);
        });
      });
      notify();
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async clear() {
      regs.clear(); evs.clear(); aliases.clear(); lastSync = null;
      const db = await dbp;
      for (const st of ["registrations", "events", "meta"]) await run(db, st, "readwrite", (s) => s.clear());
      notify();
    },
  };
}
