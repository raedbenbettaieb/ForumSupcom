import React, { useEffect, useState } from "react";
import { clock, dateTime, firstName, profileLine } from "./format";

// One person at the door: who they are, whether they're in, and what the team can do:
// check in, undo, let in with a note (ticket already used), add a note.
export default function ResultCard({ record, state, store, onAction, lastSync }) {
  const [justChecked, setJustChecked] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [noteFor, setNoteFor] = useState(null); // "note" | "duplicate_entry" | null
  const [noteText, setNoteText] = useState("");
  const reference = record?.reference;
  useEffect(() => { setJustChecked(false); setConfirmUndo(false); setNoteFor(null); setNoteText(""); }, [reference]);

  if (!record) {
    const text = {
      invalid: "This QR code isn't a REDIRECTION ticket.",
      unknown: `No registration found for ${state.raw}.`,
      "offline-unknown": `${state.raw} is not in this device's copy (last updated ${lastSync ? clock(lastSync) : "never"}), and the server can't be reached right now. If the person registered a moment ago, try again when back online, or register them at the desk.`,
    }[state.kind] || "Not found.";
    return (
      <section className="ci-card ci-result is-bad" role="status">
        <span className="ci-verdict">{state.kind === "offline-unknown" ? "? Not in the offline list" : "✕ Not registered"}</span>
        <p>{text}</p>
      </section>
    );
  }

  const events = store.eventsFor(reference);
  const pending = events.some((e) => e.pending);
  const firstCheckIn = record.checkedInAt && [...events].reverse().find((e) => e.action === "checkin" && (e.outcome === "applied" || e.outcome == null));
  // Checked in just now (here, or registered at this desk a moment ago): green, not amber.
  // ...unless the server then said someone else had already let this ticket in (two doors,
  // one QR code): that must show as a warning here, not only in the log.
  const lastCheckIn = events.find((e) => e.action === "checkin");
  const beaten = lastCheckIn?.outcome === "already";
  const kind = record.checkedInAt ? ((justChecked || state.fresh) && !beaten ? "checked" : "already") : "valid";
  const verdict = { valid: "✓ Valid ticket", already: "! Already checked in", checked: "✓ Checked in" }[kind];
  const tone = { valid: "is-good", already: "is-warn", checked: "is-good" }[kind];

  const checkIn = async () => { await onAction("checkin"); setJustChecked(true); };
  const undo = async () => {
    if (!confirmUndo) { setConfirmUndo(true); return; }
    await onAction("undo");
    setConfirmUndo(false);
    setJustChecked(false);
  };
  const sendNote = async (e) => {
    e.preventDefault();
    const text = noteText.trim();
    if (noteFor === "note" && !text) return;
    await onAction(noteFor, { text });
    setNoteFor(null);
    setNoteText("");
  };

  return (
    <section className={`ci-card ci-result ${tone}`} role="status">
      <span className="ci-verdict">{verdict}</span>
      {pending && <span className="ci-pending-tag">sending…</span>}
      <h2>{record.fullName}</h2>
      <dl>
        <dt>Profile</dt><dd>{profileLine(record)}</dd>
        {record.email && (<><dt>Email</dt><dd>{record.email}</dd></>)}
        <dt>Phone</dt><dd>{record.phone}</dd>
        <dt>Attending</dt><dd>{(record.sessions || []).join(", ")}</dd>
        <dt>Reference</dt><dd>{record.reference}{record.source === "desk" ? " · desk" : ""}</dd>
        {record.checkedInAt && (<><dt>Checked in</dt><dd>{dateTime(record.checkedInAt)}{firstCheckIn ? ` · ${firstCheckIn.device}` : ""}</dd></>)}
        {record.notes && (<><dt>Notes</dt><dd>{record.notes}</dd></>)}
      </dl>

      {kind === "valid" && (
        <button type="button" className="holo-button ci-confirm" onClick={checkIn}>Check in {firstName(record.fullName)} <span aria-hidden="true">✓</span></button>
      )}
      {kind === "already" && <p className="ci-warn-note">This ticket was already used. Check the person's ID. If it's a second person with the same ticket, let them in with a note so it stays on record.</p>}

      <div className="ci-actions">
        {kind === "already" && <button type="button" className="ci-ghost" onClick={() => setNoteFor("duplicate_entry")}>Let in with a note</button>}
        {kind !== "valid" && (
          <button type="button" className="ci-ghost" onClick={undo}>{confirmUndo ? "Tap again to undo" : "Undo check-in"}</button>
        )}
        <button type="button" className="ci-ghost" onClick={() => setNoteFor("note")}>Add note</button>
      </div>
      {noteFor && (
        <form className="ci-inline-form" onSubmit={sendNote}>
          <input autoFocus placeholder={noteFor === "note" ? "Note for the team" : "Why they were let in (optional)"} value={noteText} maxLength={500} onChange={(e) => setNoteText(e.target.value)} aria-label="Note" />
          <button type="submit" className="holo-button">{noteFor === "note" ? "Save" : "Let in"}</button>
          <button type="button" className="ci-ghost" onClick={() => setNoteFor(null)}>Cancel</button>
        </form>
      )}
    </section>
  );
}
