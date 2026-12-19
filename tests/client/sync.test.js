import { expect, it, vi } from "vitest";
import { createStore } from "../../src/checkin/store.js";
import { createPanelSync } from "../../src/checkin/sync.js";

const rec = (o) => ({
  reference: "RDX-AAAAAAAA", fullName: "Amel Ben Salah", email: "amel@example.com", phone: "22345678", status: "Student",
  organisation: "SUP'COM", level: "Master", role: null, interests: [], sessions: ["Workshops"], lunch: "yes", source: "web",
  notes: null, registeredAt: "2026-11-01T10:00:00.000Z", checkedInAt: null, updatedAt: "2026-11-01T10:00:00.000Z", ...o,
});
const unique = () => `y-${Math.random().toString(36).slice(2)}`;
const jsonResponse = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
// Wait (up to 3 s) for a condition that the outbox reaches asynchronously.
const until = async (check) => { for (let i = 0; i < 300; i++) { if (check()) return; await new Promise((r) => setTimeout(r, 10)); } throw new Error("condition not reached"); };

it("pulls the snapshot, then only changes", async () => {
  const store = createStore({ name: unique() });
  await store.ready;
  const urls = [];
  globalThis.fetch = vi.fn(async (url) => {
    urls.push(String(url));
    return jsonResponse(urls.length === 1
      ? { records: [rec({})], events: [], serverTime: "2026-11-11T07:00:00.000Z" }
      : { records: [rec({ checkedInAt: "2026-11-11T08:00:00Z", updatedAt: "2026-11-11T08:00:00Z" })], events: [{ eventId: "srv-1", reference: "RDX-AAAAAAAA", action: "checkin", device: "Door 2", deviceAt: null, serverAt: "2026-11-11T08:00:00Z", detail: { outcome: "applied" } }], serverTime: "2026-11-11T08:00:01.000Z" });
  });
  const sync = createPanelSync({ store, deviceName: "Door 1", name: unique() });
  await sync.pull();
  expect(store.all().length).toBe(1);
  expect(store.lastSync()).toBe("2026-11-11T07:00:00.000Z");
  await sync.pull();
  // Five seconds of overlap, so a change saved in the instant of the last answer is fetched.
  expect(urls[1]).toContain("since=2026-11-11T06%3A59%3A55.000Z");
  expect(store.get("RDX-AAAAAAAA").checkedInAt).toBe("2026-11-11T08:00:00Z");
  expect(store.events()[0]).toMatchObject({ eventId: "srv-1", device: "Door 2", pending: false });
  expect(sync.state().online).toBe(true);
});

it("queues a check-in offline, applies it locally, then settles it with the server's answer", async () => {
  const store = createStore({ name: unique() });
  await store.ready;
  await store.upsert([rec({})]);
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  const sync = createPanelSync({ store, deviceName: "Door 1", name: unique() });
  const local = await sync.enqueue("checkin", "RDX-AAAAAAAA");
  expect(local.checkedInAt).toBeTruthy();
  await sync.flush();
  expect(sync.state().pending).toBe(1);
  expect(sync.state().online).toBe(false);

  let sentBody = null;
  globalThis.fetch = vi.fn(async (url, init) => {
    if (String(url).includes("/sync")) {
      sentBody = JSON.parse(init.body);
      return jsonResponse({ results: [{ eventId: sentBody.events[0].eventId, outcome: "already", by: { device: "Door 2", at: "2026-11-11T07:59:00Z" }, record: rec({ checkedInAt: "2026-11-11T07:59:00Z" }) }], serverTime: "2026-11-11T08:00:01.000Z" });
    }
    return jsonResponse({ records: [], events: [], serverTime: "2026-11-11T08:00:02.000Z" });
  });
  sync.retryNow();
  await until(() => sync.state().pending === 0 && sync.state().log.length > 0);
  expect(sentBody.device).toBe("Door 1");
  expect(sync.state().pending).toBe(0);
  expect(store.get("RDX-AAAAAAAA").checkedInAt).toBe("2026-11-11T07:59:00Z");
  expect(sync.state().log[0].text).toMatch(/already checked in/i);
  expect(sync.state().log[0].text).toContain("Door 2");
});

it("registers a walk-in offline with a local reference and reconciles a merge", async () => {
  const store = createStore({ name: unique() });
  await store.ready;
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  const sync = createPanelSync({ store, deviceName: "Door 1", name: unique() });
  const local = await sync.registerAtDesk({ fullName: "Walk In", phone: "22111222", status: "Professional", organisation: "ACME", sessions: ["Workshops"], lunch: "yes" }, { checkIn: true });
  expect(local.reference).toMatch(/^RDX-/);
  expect(store.get(local.reference)).toMatchObject({ source: "desk", checkedInAt: expect.any(String) });
  await sync.flush();
  expect(sync.state().pending).toBe(1);

  globalThis.fetch = vi.fn(async (url) => {
    if (String(url).endsWith("/api/register")) return jsonResponse({ reference: "RDX-EXISTING", merged: true, record: rec({ reference: "RDX-EXISTING", fullName: "Walk In", checkedInAt: "2026-11-11T08:00:00Z" }) });
    return jsonResponse({ records: [], events: [], serverTime: "2026-11-11T08:00:02.000Z" });
  });
  sync.retryNow();
  await until(() => sync.state().pending === 0 && sync.state().log.length > 0);
  // The local reference now leads to the ticket the server joined it to.
  expect(store.all().some((r) => r.reference === local.reference)).toBe(false);
  expect(store.get(local.reference).reference).toBe("RDX-EXISTING");
  expect(store.get("RDX-EXISTING").checkedInAt).toBe("2026-11-11T08:00:00Z");
  expect(sync.state().log[0].text).toMatch(/already registered/i);
});
