// How a door event changes a person's record. Pure, so the server applies it inside its
// transaction and the panel applies it optimistically before the server confirms.
//   event = { action: "checkin" | "undo" | "note" | "duplicate_entry", at: ISO, device, detail? }
const stamp = (event) => `[${String(event.at).slice(0, 16).replace("T", " ")} · ${event.device}]`;
const addNote = (record, line) => ({ ...record, notes: record.notes ? `${record.notes}\n${line}` : line });

export function applyEvent(record, event) {
  switch (event.action) {
    case "checkin":
      return record.checkedInAt ? record : { ...record, checkedInAt: event.at };
    case "undo":
      return record.checkedInAt ? { ...record, checkedInAt: null } : record;
    case "note":
      return addNote(record, `${stamp(event)} ${event.detail?.text ?? ""}`.trim());
    case "duplicate_entry":
      return addNote(record, `${stamp(event)} Second entry on this ticket${event.detail?.text ? `: ${event.detail.text}` : ""}`);
    default:
      return record;
  }
}
