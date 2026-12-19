import React, { useState } from "react";
import { downloadTeamFile } from "../services/api";
import { toCsv } from "../../shared/csv";
import { clock, dateTime, profileLine } from "./format";
import ResultCard from "./ResultCard";

const FILTERS = [["all", "All"], ["in", "Checked in"], ["out", "Not yet"], ["desk", "Desk"]];

// Everyone registered, from this device's copy: search, filter, open a person, export.
export default function People({ store, sync, syncState }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [open, setOpen] = useState(null);
  const [message, setMessage] = useState("");
  const online = Boolean(syncState?.online);
  const list = store.search(query, { filter, sort });
  const stats = store.stats();
  const day = new Date().toISOString().slice(0, 10);

  const exportCsv = async () => {
    setMessage("");
    try {
      if (online) await downloadTeamFile("/api/checkin/export.csv", `redirection-registrations-${day}.csv`);
      else {
        const url = URL.createObjectURL(new Blob(["﻿" + toCsv(store.all())], { type: "text/csv;charset=utf-8" }));
        const a = Object.assign(document.createElement("a"), { href: url, download: `redirection-registrations-${day}-offline-copy.csv` });
        document.body.appendChild(a); a.click(); a.remove();
        setMessage("Exported this device's copy (offline).");
      }
    } catch (err) {
      setMessage(err.message);
    }
  };
  const downloadDb = async () => {
    setMessage("");
    try { await downloadTeamFile("/api/checkin/backup.sqlite", `redirection-${day}.sqlite`); } catch (err) { setMessage(err.message); }
  };

  return (
    <main className="ci-main is-wide">
      <div className="ci-toolbar">
        <input type="search" placeholder="Search name, phone, email, organisation…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search people" />
        <div className="ci-pills" role="group" aria-label="Filter">
          {FILTERS.map(([k, label]) => <button key={k} type="button" className={`ci-pill${filter === k ? " is-on" : ""}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>{label}</button>)}
        </div>
        <div className="ci-pills" role="group" aria-label="Sort">
          <button type="button" className={`ci-pill${sort === "newest" ? " is-on" : ""}`} onClick={() => setSort("newest")}>Newest</button>
          <button type="button" className={`ci-pill${sort === "name" ? " is-on" : ""}`} onClick={() => setSort("name")}>A–Z</button>
        </div>
      </div>
      <div className="ci-toolbar">
        <span className="ci-count">{list.length} shown · {stats.checkedIn} of {stats.registered} checked in{syncState?.lastSync ? ` · synced ${clock(syncState.lastSync)}` : ""}</span>
        <span style={{ flex: 1 }} />
        <button type="button" className="ci-ghost" onClick={exportCsv}>Export CSV</button>
        <button type="button" className="ci-ghost" onClick={downloadDb} disabled={!online} title={online ? "" : "Needs the server"}>Download database</button>
      </div>
      {message && <p className="ci-note">{message}</p>}

      {open && (
        <div>
          <ResultCard record={store.get(open)} state={{ reference: open }} store={store} onAction={(action, detail) => sync.enqueue(action, open, detail)} lastSync={syncState?.lastSync} />
          <button type="button" className="ci-ghost" style={{ marginTop: 8 }} onClick={() => setOpen(null)}>Close</button>
        </div>
      )}

      <table className="ci-table">
        <thead>
          <tr><th>Name</th><th>Contact</th><th>Profile</th><th>Registered</th><th>Checked in</th></tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.reference} className={r.checkedInAt ? "is-in" : ""} onClick={() => setOpen(r.reference)} tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setOpen(r.reference)}>
              <td data-col="name"><b>{r.fullName}</b>{r.source === "desk" && <> <span className="ci-tag">desk</span></>}{r.pending && <> <span className="ci-pending-tag">sending…</span></>}<small>{r.reference}</small></td>
              <td data-col="contact">{r.email}<small>{r.phone}</small></td>
              <td data-col="profile">{profileLine(r)}<small>{(r.sessions || []).join(", ")}</small></td>
              <td data-col="when">{dateTime(r.registeredAt)}</td>
              <td data-col="in">{r.checkedInAt ? dateTime(r.checkedInAt) : <span className="ci-note">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {list.length === 0 && <p className="ci-note">Nobody matches.</p>}
    </main>
  );
}
