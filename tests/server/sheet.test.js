import { expect, it, vi } from "vitest";
import { createApp } from "../../server/app.js";
import { openDb } from "../../server/db.js";
import { createSheetSync } from "../../server/sheet.js";

const env = { CHECKIN_PASSWORD_SHA256: "00", CHECKIN_TOKEN_SECRET: "s" };
const person = (n) => ({ fullName: `Person ${n}`, email: `p${n}@example.com`, phone: `2234567${n}`, status: "Student", organisation: "SUP'COM", level: "Master", sessions: ["Workshops"], consent: true, submissionId: `sub-0000000${n}` });
const seed = async (db) => {
  const app = createApp({ db, env, sheet: { schedule() {} } });
  for (const n of [1, 2]) await app.request("/api/register", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(person(n)) });
};

it("pushes pending rows in one batch and stamps them synced", async () => {
  const db = openDb(":memory:");
  await seed(db);
  const calls = [];
  const fetch = vi.fn(async (url, init) => { calls.push({ url, body: JSON.parse(init.body) }); return new Response(JSON.stringify({ ok: true, upserted: 2 }), { status: 200 }); });
  const sheet = createSheetSync({ db, url: "https://script.example/exec", secret: "shh", fetch });
  expect(sheet.status()).toMatchObject({ configured: true, pending: 2 });
  const r = await sheet.syncNow();
  expect(r).toMatchObject({ pushed: 2, remaining: 0 });
  expect(calls.length).toBe(1);
  expect(calls[0].body.secret).toBe("shh");
  expect(calls[0].body.rows.map((x) => x.fullName)).toEqual(["Person 1", "Person 2"]);
  expect(calls[0].body.rows[0]).toMatchObject({ reference: expect.stringMatching(/^RDX-/), email: "p1@example.com", sessions: "Workshops", lunch: "yes", source: "web" });
  expect(sheet.status()).toMatchObject({ pending: 0, lastError: null });
  expect(sheet.status().lastSuccess).toBeTruthy();
  expect((await sheet.syncNow()).pushed).toBe(0);
});

it("keeps rows pending when the sheet fails, and reports the error", async () => {
  const db = openDb(":memory:");
  await seed(db);
  const fetch = vi.fn(async () => new Response("boom", { status: 500 }));
  const sheet = createSheetSync({ db, url: "https://script.example/exec", secret: "shh", fetch });
  const r = await sheet.syncNow();
  expect(r.pushed).toBe(0);
  expect(r.error).toMatch(/500/);
  expect(sheet.status()).toMatchObject({ pending: 2 });
  expect(sheet.status().lastError).toMatch(/500/);
  const down = createSheetSync({ db, url: "https://script.example/exec", secret: "shh", fetch: vi.fn(async () => { throw new TypeError("fetch failed"); }) });
  expect((await down.syncNow()).error).toMatch(/fetch failed/);
});

it("a row changed after it was synced becomes pending again", async () => {
  const db = openDb(":memory:");
  await seed(db);
  const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
  const sheet = createSheetSync({ db, url: "https://script.example/exec", secret: "shh", fetch });
  await sheet.syncNow();
  await new Promise((r) => setTimeout(r, 5));
  db.prepare("UPDATE registrations SET checked_in_at = ?, updated_at = ? WHERE email = 'p1@example.com'").run(new Date().toISOString(), new Date().toISOString());
  expect(sheet.status().pending).toBe(1);
  const r = await sheet.syncNow();
  expect(r.pushed).toBe(1);
  expect(JSON.parse(fetch.mock.calls[1][1].body).rows[0].checkedInAt).toBeTruthy();
});

it("is a no-op without a URL", async () => {
  const db = openDb(":memory:");
  const sheet = createSheetSync({ db, url: "", secret: "" });
  expect(sheet.status().configured).toBe(false);
  expect(await sheet.syncNow()).toMatchObject({ pushed: 0 });
});

it("keeps working after a run that had nothing to send (as at every server start)", async () => {
  const db = openDb(":memory:");
  const fetch = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
  const sheet = createSheetSync({ db, url: "https://script.example/exec", secret: "shh", fetch });
  expect(await sheet.syncNow()).toMatchObject({ pushed: 0, remaining: 0 });
  expect(fetch).not.toHaveBeenCalled();
  await seed(db);
  expect(await sheet.syncNow()).toMatchObject({ pushed: 2, remaining: 0 });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(await sheet.syncNow()).toMatchObject({ pushed: 0, remaining: 0 });
});
