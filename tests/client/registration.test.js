import { beforeEach, expect, it, vi } from "vitest";

const form = {
  fullName: "Amel Ben Salah", email: "amel@example.com", phone: "22345678", status: "Student",
  organisation: "SUP'COM", level: "Master", sessions: ["Workshops"], consent: true,
};
let registration;
beforeEach(async () => {
  localStorage.clear();
  vi.resetModules();
  registration = await import("../../src/services/registration.js");
});

it("returns the ticket when online and remembers it", async () => {
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ reference: "RDX-AAAAAAAA" }), { status: 201 }));
  expect(await registration.submitRegistration(form)).toEqual({ reference: "RDX-AAAAAAAA" });
  expect(registration.getMyTicket()).toMatchObject({ reference: "RDX-AAAAAAAA", status: "done", form: { fullName: "Amel Ben Salah" } });
});

it("surfaces a definitive refusal (email taken) and keeps no ticket", async () => {
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ error: "This email is already registered." }), { status: 409 }));
  await expect(registration.submitRegistration(form)).rejects.toThrow(/already registered/);
  expect(registration.getMyTicket()).toBeNull();
});

it("keeps the submission while offline and completes it later with the same submissionId", async () => {
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  expect(await registration.submitRegistration(form)).toEqual({ pending: true });
  const { submissionId } = registration.getMyTicket();
  expect(registration.getMyTicket().status).toBe("pending");

  const seen = [];
  globalThis.fetch = vi.fn(async (_url, init) => {
    seen.push(JSON.parse(init.body).submissionId);
    return new Response(JSON.stringify({ reference: "RDX-BBBBBBBB" }), { status: 201 });
  });
  const changed = new Promise((resolve) => registration.onMyTicketChange((t) => t?.status === "done" && resolve(t)));
  await registration.flushOutbox();
  expect((await changed).reference).toBe("RDX-BBBBBBBB");
  expect(seen).toEqual([submissionId]);
});

it("reports a refusal that arrives later as failed", async () => {
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  await registration.submitRegistration(form);
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ error: "This email is already registered." }), { status: 409 }));
  await registration.flushOutbox();
  expect(registration.getMyTicket()).toMatchObject({ status: "failed", error: "This email is already registered." });
});

it("a submission cancelled while waiting is never sent", async () => {
  globalThis.fetch = vi.fn(async () => { throw new TypeError("Failed to fetch"); });
  expect(await registration.submitRegistration(form)).toEqual({ pending: true });
  await registration.cancelMyRegistration();
  expect(registration.getMyTicket()).toBeNull();
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ reference: "RDX-CCCCCCCC" }), { status: 201 }));
  await registration.flushOutbox();
  expect(globalThis.fetch).not.toHaveBeenCalled();
  expect(registration.getMyTicket()).toBeNull();
});

it("is queued on the device before it is sent, so a request that never answers cannot lose it", async () => {
  let release;
  globalThis.fetch = vi.fn(() => new Promise((_resolve, reject) => { release = () => reject(new TypeError("Failed to fetch")); }));
  const submitting = registration.submitRegistration(form);
  await new Promise((r) => setTimeout(r, 30)); // the request is hanging
  expect(registration.getMyTicket()).toMatchObject({ status: "pending" });
  // What a reload would find: the submission is already in the outbox.
  const req = indexedDB.open("redirection-outbox-visitor", 1);
  const count = await new Promise((resolve) => { req.onsuccess = () => { const c = req.result.transaction("items").objectStore("items").count(); c.onsuccess = () => resolve(c.result); }; });
  expect(count).toBe(1);
  release();
  expect(await submitting).toEqual({ pending: true });
});

it("treats 'too many requests' as a reason to wait, not as a refusal", async () => {
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({ error: "Too many" }), { status: 429 }));
  expect(await registration.submitRegistration(form)).toEqual({ pending: true });
  expect(registration.getMyTicket()).toMatchObject({ status: "pending" });
});
