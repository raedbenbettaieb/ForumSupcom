// A queue of things to send to the server that survives reloads, crashes and reboots
// (IndexedDB). Items wait while offline and go out in order when the connection returns.
//
//   const box = createOutbox({ name, send, onSettled });
//   await box.add(kind, payload)      // persisted, then a flush is scheduled
//   await box.flush()                 // oldest first, in runs of one kind (max 50); resolves when done
//   await box.removeWhere(fn)         // drop queued items (a submission the visitor cancelled)
//   box.subscribe(({ pending, lastError, flushing }) => …)
//   box.start()                       // flush on reconnect, on tab focus, every 20 s
//
// `send(kind, items)` returns [{ id, ok, result?, error?, retry? }] for every item, or throws
// NetworkError (nothing reached the server: keep everything, back off). Items answered with
// ok:false and no retry flag are removed and reported through onSettled as failures.
import { NetworkError } from "./api.js";

const STORE = "items";
const BATCH = 50;

const openDb = (name) => new Promise((resolve, reject) => {
  const req = indexedDB.open(`redirection-outbox-${name}`, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" }).createIndex("createdAt", "createdAt");
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
const run = (db, mode, op) => new Promise((resolve, reject) => {
  const t = db.transaction(STORE, mode);
  const req = op(t.objectStore(STORE));
  t.oncomplete = () => resolve(req?.result);
  t.onerror = () => reject(t.error);
  t.onabort = () => reject(t.error);
});

export function createOutbox({ name, send, onSettled, now = Date.now, retryBaseMs = 2000 }) {
  const dbp = openDb(name);
  const listeners = new Set();
  let flushing = false, inFlight = null, nextTry = 0, lastError = null, scheduled = null, interval = null;
  // Items are ordered by createdAt; two added in the same millisecond still get distinct,
  // increasing stamps so their order is never left to chance.
  let lastStamp = 0;
  const stamp = () => (lastStamp = Math.max(now(), lastStamp + 1));
  const cancelled = new Set(); // ids dropped by removeWhere while a flush may be holding them

  const list = async () => (await run(await dbp, "readonly", (s) => s.index("createdAt").getAll())) || [];
  const put = async (item) => run(await dbp, "readwrite", (s) => s.put(item));
  const remove = async (id) => run(await dbp, "readwrite", (s) => s.delete(id));
  const notify = async () => {
    const pending = (await list()).length;
    listeners.forEach((fn) => fn({ pending, lastError, flushing }));
  };

  // One flush at a time; callers that arrive meanwhile get the same promise, so awaiting
  // flush() always means "the queue has been worked through".
  function flush() {
    if (inFlight) return inFlight;
    if (now() < nextTry) return Promise.resolve();
    inFlight = doFlush().finally(() => { inFlight = null; });
    return inFlight;
  }
  async function doFlush() {
    flushing = true;
    notify();
    try {
      let items = await list();
      while (items.length) {
        // The oldest items of one kind, up to the first item of another kind: order across
        // kinds matters (a walk-in must be registered before the check-in that follows it).
        const kind = items[0].kind;
        const batch = [];
        for (const i of items) { if (i.kind !== kind || batch.length === BATCH) break; batch.push(i); }
        let results;
        try {
          results = await send(kind, batch);
        } catch (err) {
          if (!(err instanceof NetworkError)) console.error("outbox send failed", err);
          const attempts = batch[0].attempts + 1;
          lastError = err.message || "Sending failed.";
          for (const it of batch) if (!cancelled.has(it.id)) await put({ ...it, attempts, lastError });
          nextTry = now() + Math.min(60_000, retryBaseMs * 2 ** Math.min(attempts, 6));
          return;
        }
        lastError = null;
        nextTry = 0;
        for (const it of batch) {
          const r = results.find((x) => x.id === it.id) || { ok: false, error: "No answer for this item." };
          if (r.retry) {
            if (!cancelled.has(it.id)) await put({ ...it, attempts: it.attempts + 1, lastError: r.error || null });
            nextTry = now() + retryBaseMs;
            return;
          }
          // Report first, remove after: if the tab dies in between, the item is sent again
          // (the server answers the same) rather than vanishing unreported.
          try { await onSettled(it, r); } catch (err) { console.error(err); }
          await remove(it.id);
        }
        items = await list();
      }
    } finally {
      flushing = false;
      notify();
    }
  }

  const schedule = () => { clearTimeout(scheduled); scheduled = setTimeout(flush, 0); };
  const retryNow = () => { nextTry = 0; return flush(); };

  return {
    async add(kind, payload) {
      const id = crypto.randomUUID();
      await put({ id, kind, payload, createdAt: stamp(), attempts: 0, lastError: null });
      notify();
      schedule();
      return id;
    },
    flush,
    retryNow,
    pending: list,
    async removeWhere(match) {
      for (const it of await list()) if (match(it)) { cancelled.add(it.id); await remove(it.id); }
      notify();
    },
    subscribe(fn) { listeners.add(fn); notify(); return () => listeners.delete(fn); },
    start() {
      if (typeof window === "undefined") return;
      window.addEventListener("online", retryNow);
      document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && retryNow());
      interval = setInterval(retryNow, 20_000);
      schedule();
    },
    destroy() {
      clearInterval(interval);
      clearTimeout(scheduled);
      if (typeof window !== "undefined") window.removeEventListener("online", retryNow);
      listeners.clear();
    },
  };
}
