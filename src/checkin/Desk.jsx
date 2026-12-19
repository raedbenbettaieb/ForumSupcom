import React, { useCallback, useEffect, useRef, useState } from "react";
import QrScanner from "qr-scanner";
import { NetworkError } from "../services/api";
import { referenceFromPayload, teamRequest } from "../services/registration";
import ResultCard from "./ResultCard";
import WalkIn from "./WalkIn";

// The door: scan a ticket, type its reference, or search by name / phone / email. Works
// from this device's copy first; asks the server only for a reference it doesn't know.
export default function Desk({ store, sync, syncState }) {
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState(null); // { reference } | { kind, raw }
  const [scanning, setScanning] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [busy, setBusy] = useState(false);
  const [walkIn, setWalkIn] = useState(false);
  const videoRef = useRef(null);
  const scannerRef = useRef(null);
  const online = Boolean(syncState?.online);

  const results = query.trim().length >= 2 && !referenceFromPayload(query) ? store.search(query, { limit: 8 }) : [];
  const stats = store.stats();

  const buzz = (pattern) => { if (navigator.vibrate) navigator.vibrate(pattern); };
  const pick = (reference) => {
    setSelected({ reference });
    setQuery("");
    buzz(store.get(reference)?.checkedInAt ? [80, 60, 80] : 60);
  };

  const lookUp = useCallback(async (text) => {
    const reference = referenceFromPayload(text);
    if (!reference) { setSelected({ kind: "invalid", raw: text }); buzz([80, 60, 80, 60, 80]); return; }
    if (store.get(reference)) { pick(reference); return; }
    if (!online) { setSelected({ kind: "offline-unknown", raw: reference }); return; }
    setBusy(true);
    try {
      const r = await teamRequest(`/api/checkin/lookup?reference=${encodeURIComponent(reference)}`);
      if (r.ok) { await store.upsert([r.data.record]); pick(reference); }
      else setSelected({ kind: "unknown", raw: reference });
    } catch (err) {
      setSelected({ kind: err instanceof NetworkError ? "offline-unknown" : "unknown", raw: reference });
    } finally {
      setBusy(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, online]);

  const stopScan = useCallback(() => {
    scannerRef.current?.stop();
    scannerRef.current?.destroy();
    scannerRef.current = null;
    setScanning(false);
  }, []);
  const startScan = async () => {
    setSelected(null);
    setCameraError("");
    setScanning(true);
    await new Promise((r) => requestAnimationFrame(r)); // video element is mounted
    try {
      const scanner = new QrScanner(videoRef.current, (res) => { stopScan(); lookUp(res.data); },
        { preferredCamera: "environment", highlightScanRegion: true, highlightCodeOutline: true, returnDetailedScanResult: true });
      scannerRef.current = scanner;
      await scanner.start();
    } catch (err) {
      stopScan();
      const blocked = String(err).includes("NotAllowed");
      const insecure = typeof window !== "undefined" && !window.isSecureContext;
      setCameraError(insecure
        ? "The camera only works on an HTTPS address. Search by name or type the reference below."
        : blocked
          ? "Camera access was blocked. Allow the camera for this site in the browser settings, or search by name below."
          : "No camera could be opened on this device. Search by name or type the reference below.");
    }
  };
  useEffect(() => stopScan, [stopScan]);

  const submitSearch = (e) => {
    e.preventDefault();
    if (referenceFromPayload(query)) lookUp(query);
    else if (results.length === 1) pick(results[0].reference);
  };
  const act = (action, detail) => sync.enqueue(action, selected.reference, detail);

  return (
    <main className="ci-main">
      <div className="ci-stats" aria-live="polite">
        <span><b>{stats.checkedIn}</b> checked in</span>
        <span><b>{stats.registered}</b> registered</span>
      </div>

      {scanning ? (
        <div className="ci-card ci-scan">
          <video ref={videoRef} muted playsInline className="ci-video" />
          <p>Point the camera at the ticket's QR code.</p>
          <button type="button" className="holo-button ci-secondary" onClick={stopScan}>Cancel</button>
        </div>
      ) : walkIn ? (
        <WalkIn sync={sync} onDone={(record) => { setWalkIn(false); setSelected({ reference: record.reference, fresh: true }); }} onCancel={() => setWalkIn(false)} />
      ) : (
        <>
          <form className="ci-search" onSubmit={submitSearch} role="search">
            <input
              type="search" inputMode="search" autoComplete="off" aria-label="Find a person"
              placeholder="Name, phone, email or reference"
              value={query} onChange={(e) => setQuery(e.target.value)} />
            {results.length > 0 && (
              <ul className="ci-results">
                {results.map((r) => (
                  <li key={r.reference}>
                    <button type="button" onClick={() => pick(r.reference)}>
                      <b>{r.fullName}</b>
                      <span className={`ci-dot${r.checkedInAt ? " is-in" : ""}`} aria-label={r.checkedInAt ? "checked in" : "not yet"} />
                      <small>{[r.organisation, r.phone].filter(Boolean).join(" · ")}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {query.trim().length >= 2 && results.length === 0 && !referenceFromPayload(query) && (
              <p className="ci-note" style={{ marginTop: 8 }}>Nobody matches on this device{online ? "" : " (offline copy)"}. Try another spelling or the phone number, or register at the desk.</p>
            )}
          </form>

          {busy && <p className="ci-busy" role="status">Checking…</p>}
          {selected && !busy && (
            <ResultCard record={selected.reference ? store.get(selected.reference) : null} state={selected} store={store} onAction={act} lastSync={syncState?.lastSync} />
          )}

          <button type="button" className="ci-scan-btn" onClick={startScan}>
            <span className="ci-scan-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" /><path d="M7 12h10" /></svg>
            </span>
            {selected ? "Scan next ticket" : "Scan QR code"}
          </button>
          {cameraError && <p className="ci-error" role="alert">{cameraError}</p>}
          <button type="button" className="ci-ghost" onClick={() => { setSelected(null); setWalkIn(true); }}>+ Register someone at the desk</button>
        </>
      )}
    </main>
  );
}
