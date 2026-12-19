import { expect, it } from "vitest";
import { createStore } from "../../src/checkin/store.js";

const rec = (o) => ({
  reference: "RDX-AAAAAAAA", fullName: "Amel Ben Salah", email: "amel@example.com", phone: "22345678", status: "Student",
  organisation: "SUP'COM", level: "Master", role: null, interests: [], sessions: ["Workshops"], lunch: "yes", source: "web",
  notes: null, registeredAt: "2026-11-01T10:00:00.000Z", checkedInAt: null, updatedAt: "2026-11-01T10:00:00.000Z", ...o,
});
const unique = () => `s-${Math.random().toString(36).slice(2)}`;

it("stores, searches and filters", async () => {
  const store = createStore({ name: unique() });
  await store.ready;
  await store.upsert([rec({}), rec({ reference: "RDX-BBBBBBBB", fullName: "Sami Ayari", phone: "98765432", checkedInAt: "2026-11-11T08:00:00Z" })]);
  expect(store.all().length).toBe(2);
  expect(store.search("ayari").map((r) => r.reference)).toEqual(["RDX-BBBBBBBB"]);
  expect(store.search("2234").map((r) => r.reference)).toEqual(["RDX-AAAAAAAA"]);
  expect(store.search("", { filter: "in" }).length).toBe(1);
  expect(store.search("", { filter: "out" }).map((r) => r.fullName)).toEqual(["Amel Ben Salah"]);
  expect(store.stats()).toMatchObject({ registered: 2, checkedIn: 1 });
});

it("applies a local event at once, keeps it through a stale server pull, and settles it", async () => {
  const name = unique();
  const store = createStore({ name });
  await store.ready;
  await store.upsert([rec({})]);
  const event = { eventId: "e-1", reference: "RDX-AAAAAAAA", action: "checkin", device: "Door 1", deviceAt: "2026-11-11T08:00:00.000Z", detail: null };
  const updated = await store.applyLocal(event);
  expect(updated.checkedInAt).toBe("2026-11-11T08:00:00.000Z");
  expect(store.events()[0]).toMatchObject({ eventId: "e-1", pending: true });

  // A pull that doesn't know about the event yet must not undo it on screen.
  await store.upsert([rec({ updatedAt: "2026-11-01T10:00:00.000Z" })]);
  expect(store.get("RDX-AAAAAAAA").checkedInAt).toBe("2026-11-11T08:00:00.000Z");

  await store.settleEvent("e-1", { outcome: "applied", serverAt: "2026-11-11T08:00:02.000Z", record: rec({ checkedInAt: "2026-11-11T08:00:02.000Z", updatedAt: "2026-11-11T08:00:02.000Z" }) });
  expect(store.get("RDX-AAAAAAAA").checkedInAt).toBe("2026-11-11T08:00:02.000Z");
  expect(store.events()[0].pending).toBe(false);

  // Everything survives a reopen.
  const again = createStore({ name });
  await again.ready;
  expect(again.get("RDX-AAAAAAAA").checkedInAt).toBe("2026-11-11T08:00:02.000Z");
  expect(again.events().length).toBe(1);
});

it("remembers the last sync time and notifies subscribers", async () => {
  const store = createStore({ name: unique() });
  await store.ready;
  let calls = 0;
  store.subscribe(() => calls++);
  await store.setLastSync("2026-11-11T07:00:00.000Z");
  expect(store.lastSync()).toBe("2026-11-11T07:00:00.000Z");
  await store.upsert([rec({})]);
  expect(calls).toBeGreaterThanOrEqual(2);
});
