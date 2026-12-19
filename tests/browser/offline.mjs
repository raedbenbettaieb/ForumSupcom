// Browser proof of the offline flows, against a running server (default http://localhost:8090,
// team password "team"). Run:  node tests/browser/offline.mjs [baseUrl] [password] [shotsDir]
// Needs the installed Chrome and playwright-core (npm i -D playwright-core).
//   1. A visitor registers with no connection, comes back online, and gets the ticket.
//   2. Two phones check the same person in while offline; after reconnecting, one is
//      "checked in" and the other is told who was first; the person is counted once.
//   3. A walk-in registered offline reaches the server and the People list.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const BASE = process.argv[2] || "http://localhost:8090";
const PASSWORD = process.argv[3] || "team";
const SHOTS = process.argv[4] || "";
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const CHROME = process.env.CHROME || "C:/Program Files/Google/Chrome/Application/chrome.exe";

let failures = 0;
const check = (ok, what) => { console.log(`${ok ? "PASS" : "FAIL"}  ${what}`); if (!ok) failures++; };
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }) : Promise.resolve());
const stamp = Date.now().toString(36);

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

// Register two people through the API so the panel has data.
const api = async (path, body, token) => {
  const r = await fetch(BASE + path, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, data: await r.json().catch(() => ({})) };
};
const person = (n) => ({ fullName: `Test Person ${n} ${stamp}`, email: `person${n}-${stamp}@example.com`, phone: `2255${String(n).padStart(4, "0")}`, status: "Student", organisation: "SUP'COM", level: "Master", sessions: ["Workshops"], consent: true, submissionId: `e2e-${stamp}-${n}` });
const refA = (await api("/api/register", person(1))).data.reference;
check(/^RDX-/.test(refA), `seed registration created (${refA})`);
const refB = (await api("/api/register", person(2))).data.reference;

// ---------- 1. Visitor registers offline ----------
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { sessionStorage.setItem("redirection-intro-seen", "1"); } catch { /* ignore */ } });
  await page.goto(`${BASE}/#register`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".rf-card", { timeout: 60000 });
  await ctx.setOffline(true);
  const name = `Offline Visitor ${stamp}`;
  await page.fill('input[autocomplete="name"]', name);
  await page.fill('input[autocomplete="email"]', `offline-${stamp}@example.com`);
  await page.fill('input[autocomplete="tel"]', "22 111 222");
  await page.click("button.rf-next");
  await page.click('button.rf-choice:has-text("Student")');
  await page.fill('input[autocomplete="organization"]', "SUP'COM");
  await page.selectOption("select", "Master");
  await page.click("button.rf-next");
  await page.click("button.rf-next");
  await page.check('.rf-consent input[type="checkbox"]');
  await page.click("button.rf-next");
  await page.waitForSelector(".rf-pending", { timeout: 15000 });
  check(true, "visitor sees the 'saved on this device' screen while offline");
  await shot(page, "1-visitor-pending");
  await ctx.setOffline(false);
  await page.waitForSelector(".rf-ref", { timeout: 40000 });
  const refText = await page.textContent(".rf-ref");
  check(/RDX-/.test(refText), `ticket appeared after reconnecting (${refText.trim()})`);
  await shot(page, "1-visitor-ticket");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".rf-ref", { timeout: 60000 });
  check(true, "ticket shown again after a reload");
  await ctx.close();
}

// ---------- 2. Two phones, same person, offline ----------
const unlockPanel = async (ctx, device) => {
  const page = await ctx.newPage();
  await page.goto(`${BASE}/checkin`, { waitUntil: "domcontentloaded" });
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button:has-text("Unlock")');
  await page.fill('input[aria-label="Device name"]', device);
  await page.click('button:has-text("Continue")');
  await page.waitForSelector(".ci-tabs", { timeout: 30000 });
  await page.waitForSelector(".ci-sync:has-text('synced')", { timeout: 30000 });
  return page;
};
const ctxB = await browser.newContext({ viewport: { width: 420, height: 900 } });
const ctxC = await browser.newContext({ viewport: { width: 420, height: 900 } });
const phoneB = await unlockPanel(ctxB, "Door 1 · B");
const phoneC = await unlockPanel(ctxC, "Door 2 · C");
check(true, "two panels unlocked and synced");
await shot(phoneB, "2-desk");

const findAndOpen = async (page, text) => {
  await page.fill('input[aria-label="Find a person"]', text);
  await page.click(`.ci-results button:has-text("${text}")`);
  await page.waitForSelector(".ci-result");
};
await ctxB.setOffline(true);
await ctxC.setOffline(true);
for (const page of [phoneB, phoneC]) {
  await findAndOpen(page, `Test Person 1 ${stamp}`);
  await page.click(".ci-confirm");
  await page.waitForSelector(".ci-result.is-good:has-text('Checked in')");
}
check(true, "both phones checked the person in while offline");
await phoneB.waitForSelector(".ci-sync:has-text('Offline')");
await shot(phoneB, "2-offline-badge");
await ctxB.setOffline(false);
await ctxC.setOffline(false);
await phoneB.waitForSelector(".ci-sync:has-text('synced')", { timeout: 40000 });
await phoneC.waitForSelector(".ci-sync:has-text('synced')", { timeout: 40000 });
await phoneB.waitForFunction(() => !document.querySelector(".ci-sync")?.textContent.includes("pending"), null, { timeout: 40000 });
await phoneC.waitForFunction(() => !document.querySelector(".ci-sync")?.textContent.includes("pending"), null, { timeout: 40000 });
const token = (await api("/api/checkin/login", { password: PASSWORD })).data.token;
const rec = (await api(`/api/checkin/lookup?reference=${refA}`, null, token)).data.record;
check(Boolean(rec.checkedInAt), "server has the person checked in once");
const events = (await api("/api/checkin/registrations", null, token)).data.events.filter((e) => e.reference === refA && e.action === "checkin");
check(events.length === 2 && events.filter((e) => e.detail?.outcome === "already").length === 1, "server kept both events, one marked 'already'");
await phoneB.click('.ci-tab:has-text("Log")');
await phoneC.click('.ci-tab:has-text("Log")');
const logB = await phoneB.textContent(".ci-log");
const logC = await phoneC.textContent(".ci-log");
check(/already checked in/.test(logB + logC), "the second phone's log says who was first");
await shot(phoneC, "2-log");

// ---------- 3. Walk-in registered offline ----------
await phoneB.click('.ci-tab:has-text("Desk")');
await ctxB.setOffline(true);
await phoneB.click('button:has-text("Register someone at the desk")');
await phoneB.fill('.ci-form input[autocomplete="off"]', `Walk In ${stamp}`);
await phoneB.fill('.ci-form input[type="tel"]', "22 333 444");
await phoneB.fill('.ci-form input[type="email"]', "");
await phoneB.fill('.ci-form .is-two input:not([type])', "ACME");
await phoneB.selectOption(".ci-form select", "Master");
await phoneB.click('button:has-text("Register and check in")');
await phoneB.waitForSelector(".ci-result.is-good");
check(true, "walk-in registered and checked in offline");
await shot(phoneB, "3-walkin-offline");
await ctxB.setOffline(false);
await phoneB.waitForFunction(() => !document.querySelector(".ci-sync")?.textContent.includes("pending"), null, { timeout: 40000 });
const all = (await api("/api/checkin/registrations", null, token)).data.records;
const walk = all.find((r) => r.fullName === `Walk In ${stamp}`);
check(Boolean(walk && walk.source === "desk" && walk.checkedInAt), "walk-in reached the server as a desk registration, checked in");
await phoneB.click('.ci-tab:has-text("People")');
await phoneB.waitForSelector(".ci-table");
check((await phoneB.textContent(".ci-table")).includes(`Walk In ${stamp}`), "walk-in listed in People");
await shot(phoneB, "3-people");
await phoneB.click('.ci-tab:has-text("Stats")');
await shot(phoneB, "3-stats");

// ---------- 4. The panel reopens with no network (service worker) ----------
await phoneB.click('.ci-tab:has-text("Desk")');
await phoneB.waitForFunction(() => navigator.serviceWorker?.controller != null, null, { timeout: 20000 }).catch(() => {});
await ctxB.setOffline(true);
let reopened = true;
try {
  await phoneB.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
  await phoneB.waitForSelector(".ci-tabs", { timeout: 20000 });
} catch { reopened = false; }
check(reopened, "the panel reloads and opens with no network");
if (reopened) {
  await findAndOpen(phoneB, `Test Person 2 ${stamp}`);
  await phoneB.click(".ci-confirm");
  await phoneB.waitForSelector(".ci-result.is-good:has-text('Checked in')");
  check(true, "a check-in works after an offline reload");
  await shot(phoneB, "4-offline-reload");
  await ctxB.setOffline(false);
  await phoneB.evaluate(() => window.dispatchEvent(new Event("online")));
  await phoneB.waitForSelector(".ci-sync:has-text('synced')", { timeout: 40000 });
  const two = (await api(`/api/checkin/lookup?reference=${refB}`, null, token)).data.record;
  check(Boolean(two?.checkedInAt), "that check-in reached the server after reconnecting");
}

await browser.close();
console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
