import React, { useEffect, useMemo, useReducer, useState } from "react";
import CompassRing from "../components/ui/CompassRing";
import { EVENT } from "../config/event";
import { hasCheckInSession, lockCheckIn, unlockCheckIn } from "../services/registration";
import { createStore } from "./store";
import { createPanelSync } from "./sync";
import { clock } from "./format";
import { styles } from "./styles";
import Desk from "./Desk";
import People from "./People";
import Stats from "./Stats";
import Log from "./Log";

const DEVICE_KEY = "redirection-device-name";
const readDevice = () => { try { return localStorage.getItem(DEVICE_KEY) || ""; } catch { return ""; } };
const TABS = [["desk", "Desk"], ["people", "People"], ["stats", "Stats"], ["log", "Log"]];

// The entrance team's panel: password, a name for this phone, then four tabs. Everything
// works from this device's own copy of the data (store) and syncs when it can (sync).
export default function CheckIn() {
  const [unlocked, setUnlocked] = useState(hasCheckInSession);
  const [device, setDevice] = useState(readDevice);
  const [tab, setTab] = useState("desk");
  const store = useMemo(() => createStore(), []);
  const [ready, setReady] = useState(false);
  const [storeError, setStoreError] = useState(null);
  const [, bump] = useReducer((x) => x + 1, 0);
  useEffect(() => {
    store.ready.then(() => setReady(true), (err) => setStoreError(err?.message || "storage unavailable"));
    return store.subscribe(bump);
  }, [store]);

  const sync = useMemo(() => (device ? createPanelSync({ store, deviceName: device }) : null), [store, device]);
  const [syncState, setSyncState] = useState(null);
  useEffect(() => {
    if (!sync) return undefined;
    const off = sync.subscribe(setSyncState);
    if (hasCheckInSession()) sync.start();
    return () => { off(); sync.stop(); };
  }, [sync]);
  // A session that expired on the server locks the page; pending work stays queued.
  useEffect(() => { if (syncState?.locked) setUnlocked(false); }, [syncState?.locked]);

  const unlock = () => {
    setUnlocked(true);
    if (sync) { sync.start(); sync.unlock(); }
  };
  const lock = () => { lockCheckIn(); setUnlocked(false); };
  const saveDevice = (name) => { try { localStorage.setItem(DEVICE_KEY, name); } catch { /* blocked */ } setDevice(name); };

  const pendingCount = syncState?.pending ?? 0;
  const counts = ready ? store.stats() : null;

  return (
    <div className="ci">
      <header className="ci-top">
        <img src="/LOGO_SUPCOM_light.png" alt="SUP'COM" />
        <span className="ci-title">{EVENT.name} · Check-in</span>
        {device && <span className="ci-device">{device}</span>}
        {unlocked && syncState && <SyncBadge state={syncState} />}
        {unlocked && <button type="button" className="ci-link" onClick={lock}>Lock</button>}
      </header>

      {!unlocked ? (
        <Gate onUnlock={unlock} pending={pendingCount} />
      ) : !device ? (
        <DeviceName onSave={saveDevice} />
      ) : storeError ? (
        <main className="ci-main">
          <p className="ci-busy" role="alert">
            This browser won't let the panel keep its offline copy ({storeError}). Leave private
            browsing, or open the panel in Chrome or Safari, then reload.
          </p>
        </main>
      ) : !ready ? (
        <main className="ci-main"><p className="ci-busy">Opening this device's copy…</p></main>
      ) : (
        <>
          <nav className="ci-tabs" aria-label="Panel sections">
            {TABS.map(([key, label]) => (
              <button key={key} type="button" className={`ci-tab${tab === key ? " is-active" : ""}`} aria-current={tab === key ? "page" : undefined} onClick={() => setTab(key)}>
                {label}
                {key === "people" && counts && <small>{counts.registered}</small>}
                {key === "log" && pendingCount > 0 && <small>{pendingCount} pending</small>}
              </button>
            ))}
          </nav>
          {tab === "desk" && <Desk store={store} sync={sync} syncState={syncState} />}
          {tab === "people" && <People store={store} sync={sync} syncState={syncState} />}
          {tab === "stats" && <Stats store={store} syncState={syncState} />}
          {tab === "log" && <Log store={store} syncState={syncState} />}
        </>
      )}
      <style>{styles}</style>
    </div>
  );
}

function SyncBadge({ state }) {
  const { online, pending, flushing, lastSync, locked } = state;
  let cls = "", text;
  if (locked) { cls = "is-bad"; text = "Session expired"; }
  else if (!online) { cls = "is-off"; text = pending ? `Offline · ${pending} pending` : "Offline · working from this device"; }
  else if (pending) { cls = "is-busy"; text = `Sending ${pending}…`; }
  else text = lastSync ? `Online · synced ${clock(lastSync)}` : "Online";
  if (flushing && online) cls += " is-busy";
  return <span className={`ci-sync ${cls}`} role="status" aria-live="polite"><i aria-hidden="true" />{text}</span>;
}

function Gate({ onUnlock, pending }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await unlockCheckIn(password);
      setPassword("");
      onUnlock();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="ci-main">
      <form className="ci-card ci-gate" onSubmit={submit}>
        <span className="ci-badge"><CompassRing /><b>🔒</b></span>
        <h1>Team access</h1>
        <p>Enter the check-in password shared with the entrance team.</p>
        {pending > 0 && <p className="ci-warn-note">{pending} action{pending > 1 ? "s" : ""} from this device still waiting to be sent. They are safe and will go out once you unlock.</p>}
        <input type="password" autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} aria-label="Check-in password" autoFocus />
        {error && <p className="ci-error" role="alert">{error}</p>}
        <button type="submit" className="holo-button" disabled={busy || !password}>Unlock <span aria-hidden="true">→</span></button>
      </form>
    </main>
  );
}

function DeviceName({ onSave }) {
  const [name, setName] = useState("");
  return (
    <main className="ci-main">
      <form className="ci-card ci-gate" onSubmit={(e) => { e.preventDefault(); if (name.trim()) onSave(name.trim().slice(0, 40)); }}>
        <span className="ci-badge"><CompassRing /><b>📱</b></span>
        <h1>Name this device</h1>
        <p>Written next to every check-in made here, so the team can tell phones apart. For example "Door 1 · Hichem".</p>
        <input type="text" placeholder="Door 1 · your name" value={name} onChange={(e) => setName(e.target.value)} aria-label="Device name" autoFocus />
        <button type="submit" className="holo-button" disabled={!name.trim()}>Continue <span aria-hidden="true">→</span></button>
      </form>
    </main>
  );
}
