// Door events: appended to checkin_events and applied to the person's row in the caller's
// transaction, idempotently by event_id. Returns what happened so the device can show it.
//   outcome: applied | duplicate (event seen before) | already (checked in earlier by someone)
//            | noop (undo of a person not checked in) | unknown (no such reference)
import { nowIso, toRecord } from "./db.js";
import { applyEvent } from "../shared/checkinState.js";

export function recordEvent(db, { eventId, reference, action, device, deviceAt = null, detail = null }) {
  const row = db.prepare("SELECT * FROM registrations WHERE reference = ?").get(reference);
  if (!row) return { outcome: "unknown", record: null };
  const record = toRecord(row);
  if (db.prepare("SELECT 1 FROM checkin_events WHERE event_id = ?").get(eventId)) return { outcome: "duplicate", record };

  const at = nowIso();
  const next = applyEvent(record, { action, at, device, detail });
  let outcome = "applied", by = null;
  if (action === "checkin" && record.checkedInAt) {
    outcome = "already";
    const first = db.prepare(
      "SELECT device, server_at FROM checkin_events WHERE reference = ? AND action = 'checkin' AND server_at <= ? ORDER BY id DESC LIMIT 1",
    ).get(reference, record.checkedInAt);
    by = first ? { device: first.device, at: first.server_at } : { device: "unknown", at: record.checkedInAt };
  }
  if (action === "undo" && !record.checkedInAt) outcome = "noop";

  db.prepare("INSERT INTO checkin_events (event_id, reference, action, device, device_at, server_at, detail) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(eventId, reference, action, device, deviceAt, at, JSON.stringify({ ...(detail || {}), outcome }));
  if (next.checkedInAt !== record.checkedInAt || next.notes !== record.notes) {
    db.prepare("UPDATE registrations SET checked_in_at = ?, notes = ?, updated_at = ? WHERE reference = ?").run(next.checkedInAt, next.notes, at, reference);
    return { outcome, record: { ...next, updatedAt: at }, by };
  }
  return { outcome, record, by };
}
