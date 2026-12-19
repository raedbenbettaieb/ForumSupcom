// Google Sheet mirror. Rows that changed since they were last pushed (sheet_synced_at NULL
// or older than updated_at) go to an Apps Script web app that upserts them by reference.
// Runs shortly after every write, every two minutes, and on demand from the panel. The
// Sheet never blocks a registration: failures are logged, kept pending and retried.
//
//   createSheetSync({ db, url, secret, fetch?, debounceMs?, intervalMs? })
//     -> { schedule(), start(), stop(), syncNow(), status() }
import { toRecord } from "./db.js";
import { spreadsheetSafe as safe } from "../shared/csv.js";

const BATCH = 100;

const rowOf = (r) => ({
  reference: r.reference, fullName: safe(r.fullName), email: safe(r.email || ""), phone: r.phone, status: r.status,
  organisation: safe(r.organisation), level: r.level || "", role: safe(r.role || ""), interests: r.interests.join("; "),
  sessions: r.sessions.join("; "), lunch: r.lunch, source: r.source, notes: safe(r.notes || ""),
  registeredAt: r.registeredAt, checkedInAt: r.checkedInAt || "", updatedAt: r.updatedAt,
});

export function createSheetSync({ db, url, secret, fetch = globalThis.fetch, debounceMs = 5000, intervalMs = 120_000 }) {
  const configured = Boolean(url && secret);
  const status = { configured, lastSuccess: null, lastError: null, lastAttempt: null };
  let timer = null, interval = null, running = null;

  const pendingRows = () => db.prepare(
    "SELECT * FROM registrations WHERE sheet_synced_at IS NULL OR sheet_synced_at < updated_at ORDER BY updated_at LIMIT ?",
  ).all(BATCH).map(toRecord);
  const pendingCount = () => db.prepare("SELECT count(*) AS n FROM registrations WHERE sheet_synced_at IS NULL OR sheet_synced_at < updated_at").get().n;

  async function pushBatch(records) {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ secret, rows: records.map(rowOf) }),
      redirect: "follow", // Apps Script answers through a redirect
      signal: AbortSignal.timeout(60_000), // a call that never answers must not block the next ones
    });
    if (!response.ok) throw new Error(`Sheet answered ${response.status}`);
    const data = await response.json().catch(() => ({}));
    if (data.ok !== true) throw new Error(`Sheet refused the rows: ${data.error || "unknown error"}`);
    // Stamp each row with the version we sent, so a row changed meanwhile stays pending.
    const stamp = db.prepare("UPDATE registrations SET sheet_synced_at = ? WHERE reference = ? AND updated_at = ?");
    for (const r of records) stamp.run(r.updatedAt, r.reference, r.updatedAt);
  }

  async function syncNow() {
    if (!configured) return { pushed: 0, remaining: 0 };
    if (running) return running;
    // `running` is cleared in a .finally() callback, which always runs after the assignment
    // below. (Clearing it inside the function would happen BEFORE the assignment whenever
    // the run finishes without waiting for anything, e.g. with no rows to send, and the
    // finished promise would then block every later sync.)
    running = (async () => {
      let pushed = 0;
      status.lastAttempt = new Date().toISOString();
      try {
        for (let rounds = 0; rounds < 50; rounds++) {
          const batch = pendingRows();
          if (!batch.length) break;
          await pushBatch(batch);
          pushed += batch.length;
        }
        status.lastSuccess = new Date().toISOString();
        status.lastError = null;
        return { pushed, remaining: pendingCount() };
      } catch (err) {
        status.lastError = err.message;
        console.warn("sheet sync failed:", err.message);
        return { pushed, remaining: pendingCount(), error: err.message };
      }
    })().finally(() => { running = null; });
    return running;
  }

  return {
    // Called after a write: push soon, coalescing bursts.
    schedule() {
      if (!configured) return;
      clearTimeout(timer);
      timer = setTimeout(syncNow, debounceMs);
      timer.unref?.();
    },
    start() {
      if (!configured) { console.log("Google Sheet mirror: not configured (SHEET_WEBHOOK_URL/SECRET empty)."); return; }
      interval = setInterval(syncNow, intervalMs);
      interval.unref?.();
      this.schedule();
    },
    stop() { clearTimeout(timer); clearInterval(interval); },
    syncNow,
    status: () => ({ ...status, pending: pendingCount() }),
  };
}
