import { expect, it, vi } from "vitest";
import { createOutbox } from "../../src/services/outbox.js";
import { NetworkError } from "../../src/services/api.js";

const unique = () => `t-${Math.random().toString(36).slice(2)}`;

it("keeps items while offline, sends them in order when back, drops definitive failures", async () => {
  let online = false;
  const sent = [];
  const settled = [];
  const box = createOutbox({
    name: unique(),
    retryBaseMs: 1,
    send: async (kind, items) => {
      if (!online) throw new NetworkError("offline");
      sent.push(...items.map((i) => i.payload.n));
      return items.map((i) => (i.payload.n === 2 ? { id: i.id, ok: false, error: "rejected" } : { id: i.id, ok: true, result: { n: i.payload.n } }));
    },
    onSettled: (item, r) => settled.push([item.payload.n, r.ok]),
  });
  await box.add("registration", { n: 1 });
  await box.add("registration", { n: 2 });
  await box.add("registration", { n: 3 });
  await box.flush();
  expect((await box.pending()).length).toBe(3);
  expect((await box.pending())[0].attempts).toBe(1);

  online = true;
  await new Promise((r) => setTimeout(r, 5));
  await box.flush();
  expect(sent).toEqual([1, 2, 3]);
  expect(await box.pending()).toEqual([]);
  expect(settled).toEqual([[1, true], [2, false], [3, true]]);
});

it("backs off after a network failure and tells subscribers", async () => {
  const send = vi.fn(async () => { throw new NetworkError("down"); });
  const box = createOutbox({ name: unique(), retryBaseMs: 10_000, send, onSettled() {} });
  const states = [];
  box.subscribe((s) => states.push(s));
  await box.add("event", { x: 1 });
  await box.flush();
  await box.flush();
  expect(send).toHaveBeenCalledTimes(1);
  await new Promise((r) => setTimeout(r, 5));
  expect(states.at(-1)).toMatchObject({ pending: 1, lastError: "down", flushing: false });
});

it("sends batches of one kind at a time, oldest first", async () => {
  const calls = [];
  const box = createOutbox({ name: unique(), send: async (kind, items) => { calls.push([kind, items.length]); return items.map((i) => ({ id: i.id, ok: true })); }, onSettled() {} });
  await box.add("event", { a: 1 });
  await box.add("event", { a: 2 });
  await box.add("registration", { b: 1 });
  await box.flush();
  expect(calls).toEqual([["event", 2], ["registration", 1]]);
});

it("survives being reopened: items persist in IndexedDB", async () => {
  const name = unique();
  const a = createOutbox({ name, send: async () => { throw new NetworkError("x"); }, onSettled() {} });
  await a.add("event", { keep: true });
  const b = createOutbox({ name, send: async (k, items) => items.map((i) => ({ id: i.id, ok: true })), onSettled() {} });
  expect((await b.pending()).map((i) => i.payload)).toEqual([{ keep: true }]);
});

it("keeps the order across kinds: nothing jumps ahead of an older item of another kind", async () => {
  const calls = [];
  const box = createOutbox({ name: unique(), send: async (kind, items) => { calls.push([kind, items.map((i) => i.payload.n)]); return items.map((i) => ({ id: i.id, ok: true })); }, onSettled() {} });
  await box.add("event", { n: 1 });
  await box.add("registration", { n: 2 });
  await box.add("event", { n: 3 }); // e.g. the check-in of the walk-in registered just before
  await box.flush();
  expect(calls).toEqual([["event", [1]], ["registration", [2]], ["event", [3]]]);
});

it("flush() resolves only when the running flush has finished", async () => {
  let release;
  const gate = new Promise((r) => (release = r));
  const settled = [];
  const box = createOutbox({ name: unique(), send: async (_k, items) => { await gate; return items.map((i) => ({ id: i.id, ok: true })); }, onSettled: (it) => settled.push(it.payload.n) });
  await box.add("event", { n: 1 });
  const first = box.flush();
  const second = box.flush();
  let done = false;
  second.then(() => (done = true));
  await new Promise((r) => setTimeout(r, 10));
  expect(done).toBe(false);
  release();
  await Promise.all([first, second]);
  expect(settled).toEqual([1]);
  expect((await box.pending()).length).toBe(0);
});

it("removeWhere drops queued items", async () => {
  const send = vi.fn(async () => { throw new NetworkError("offline"); });
  const box = createOutbox({ name: unique(), send, onSettled() {} });
  await box.add("registration", { submissionId: "a" });
  await box.add("registration", { submissionId: "b" });
  await box.removeWhere((it) => it.payload.submissionId === "a");
  expect((await box.pending()).map((i) => i.payload.submissionId)).toEqual(["b"]);
});
