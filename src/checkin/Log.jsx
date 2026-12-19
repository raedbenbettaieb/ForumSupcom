import React, { useCallback, useEffect, useState } from "react";
import { teamRequest } from "../services/registration";
import { clock } from "./format";

// The Google Sheet mirror: status from the server and a "Sync now" button.
function SheetStatus({ online }) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const r = await teamRequest("/api/sheet/status"); if (r.ok) setStatus(r.data); } catch { /* offline: keep the last status */ }
  }, []);
  useEffect(() => { if (online) load(); }, [online, load]);
  const syncNow = async () => {
    setBusy(true);
    try { const r = await teamRequest("/api/sheet/sync", { method: "POST" }); if (r.ok) await load(); } catch { /* shown by the badge */ } finally { setBusy(false); }
  };
  if (!status) return null;
  if (!status.configured) return <p className="ci-note">Google Sheet mirror: not configured on the server.</p>;
  return (
    <div className="ci-toolbar">
      <span className="ci-note">
        Google Sheet: {status.pending === 0 ? "up to date" : `${status.pending} row${status.pending > 1 ? "s" : ""} waiting`}
        {status.lastSuccess ? ` · last synced ${clock(status.lastSuccess)}` : ""}
        {status.lastError ? ` · last error: ${status.lastError}` : ""}
      </span>
      <span style={{ flex: 1 }} />
      <button type="button" className="ci-ghost" onClick={syncNow} disabled={busy || !online}>{busy ? "Syncing…" : "Sync now"}</button>
    </div>
  );
}

const ACTION_TEXT = { checkin: "checked in", undo: "check-in undone", note: "note added", duplicate_entry: "let in on a used ticket", desk_register: "registered at the desk" };

// What happened, newest first: door events (from every device, once synced) and this
// device's sync messages (conflicts, merges, refusals).
export default function Log({ store, syncState }) {
  const events = store.events({ limit: 200 }).map((e) => {
    const who = store.get(e.reference)?.fullName || e.reference;
    const outcome = e.pending ? "sending…" : e.outcome && e.outcome !== "applied" ? e.outcome : "";
    return { at: e.serverAt || e.deviceAt, kind: e.pending ? "warn" : e.outcome === "already" || e.outcome === "unknown" ? "warn" : "info", text: `${who}: ${ACTION_TEXT[e.action] || e.action}`, meta: [e.device, e.detail?.text, outcome].filter(Boolean).join(" · ") };
  });
  const messages = (syncState?.log || []).map((l) => ({ at: l.at, kind: l.kind, text: l.text, meta: "sync" }));
  const lines = [...events, ...messages].sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 300);
  return (
    <main className="ci-main">
      <SheetStatus online={Boolean(syncState?.online)} />
      {lines.length === 0 && <p className="ci-note">Nothing yet. Check-ins, undos, notes and sync messages will show here.</p>}
      <ul className="ci-log">
        {lines.map((l, i) => (
          <li key={`${l.at}-${i}`} className={`is-${l.kind}`}>
            <time dateTime={l.at}>{clock(l.at)}</time>
            <span>{l.text}{l.meta && <> <small>· {l.meta}</small></>}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
