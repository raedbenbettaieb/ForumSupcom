import { expect, it } from "vitest";
import { applyEvent } from "../../shared/checkinState.js";

const base = { reference: "RDX-AAAAAAAA", checkedInAt: null, notes: null };

it("check-in sets the time once", () => {
  const a = applyEvent(base, { action: "checkin", at: "2026-11-11T08:00:00Z", device: "Door 1" });
  expect(a.checkedInAt).toBe("2026-11-11T08:00:00Z");
  const b = applyEvent(a, { action: "checkin", at: "2026-11-11T08:05:00Z", device: "Door 2" });
  expect(b.checkedInAt).toBe("2026-11-11T08:00:00Z");
});

it("undo clears it and a later check-in sets a new time", () => {
  const a = applyEvent(base, { action: "checkin", at: "2026-11-11T08:00:00Z", device: "D" });
  const u = applyEvent(a, { action: "undo", at: "2026-11-11T08:01:00Z", device: "D" });
  expect(u.checkedInAt).toBeNull();
  expect(applyEvent(u, { action: "checkin", at: "2026-11-11T09:00:00Z", device: "D" }).checkedInAt).toBe("2026-11-11T09:00:00Z");
});

it("note appends with device and time; duplicate_entry leaves state alone", () => {
  const n = applyEvent(base, { action: "note", at: "2026-11-11T08:00:00Z", device: "Door 1", detail: { text: "ID checked" } });
  expect(n.notes).toContain("ID checked");
  expect(n.notes).toContain("Door 1");
  const d = applyEvent(n, { action: "duplicate_entry", at: "2026-11-11T08:02:00Z", device: "Door 1" });
  expect(d.checkedInAt).toBeNull();
  expect(d.notes.split("\n").length).toBe(2);
});
