// One process, one port: the built site, the /checkin page and /api, with SQLite next to it.
// Configuration comes from .env (see .env.example); `npm start` loads it.
import { existsSync, readFileSync } from "node:fs";
import { createServer as createHttpsServer } from "node:https";
import { join, resolve } from "node:path";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { createApp } from "./app.js";
import { openDb } from "./db.js";
import { createSheetSync } from "./sheet.js";
import { startBackupSchedule } from "./backup.js";

const env = process.env;
const PORT = Number(env.PORT || 8080);
const HOST = env.HOST || "0.0.0.0"; // behind Caddy: 127.0.0.1
const DATA_DIR = resolve(env.DATA_DIR || "./data");
const DIST = resolve("dist");

const db = openDb(join(DATA_DIR, "registrations.sqlite"));
const sheet = createSheetSync({ db, url: env.SHEET_WEBHOOK_URL, secret: env.SHEET_WEBHOOK_SECRET });
const app = createApp({ db, env, sheet });

// The site: hashed assets are cached for a year, index.html never (so updates show at once).
const indexFile = join(DIST, "index.html");
if (!existsSync(indexFile)) console.warn("dist/index.html not found: run `npm run build` to serve the site.");
const indexHtml = () => new Response(readFileSync(indexFile), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
app.get("/", indexHtml);
app.get("/checkin", indexHtml);
app.get("/checkin/", indexHtml);
// The service worker must always be re-checked, or phones would keep an old version.
app.get("/sw.js", (c) => {
  const file = join(DIST, "sw.js");
  if (!existsSync(file)) return c.text("Not found.", 404);
  return c.body(readFileSync(file), 200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-cache" });
});
app.use("/assets/*", serveStatic({ root: "./dist", onFound: (_path, c) => c.header("cache-control", "public, max-age=31536000, immutable") }));
// Pictures, logos, the video: an hour fresh, then revalidated in the background for a day.
app.use("/*", serveStatic({ root: "./dist", onFound: (_path, c) => c.header("cache-control", "public, max-age=3600, stale-while-revalidate=86400") }));
// Unknown pages open the site (it routes by #hash). A missing file is a real 404: answering
// with the HTML page would hand a browser "JavaScript" or a "font" it cannot read.
app.notFound((c) => {
  if (c.req.path.startsWith("/api/")) return c.json({ error: "Not found." }, 404);
  if (/\.[A-Za-z0-9]{2,5}$/.test(c.req.path)) return c.text("Not found.", 404, { "cache-control": "no-store" });
  return indexHtml();
});

// HTTPS straight from this process when certificate files are given; otherwise plain HTTP
// behind the university's proxy.
const tls = env.TLS_CERT_FILE && env.TLS_KEY_FILE ? { cert: readFileSync(env.TLS_CERT_FILE), key: readFileSync(env.TLS_KEY_FILE) } : null;
const server = serve(
  { fetch: app.fetch, port: PORT, hostname: HOST, ...(tls ? { createServer: createHttpsServer, serverOptions: tls } : {}) },
  (info) => console.log(`REDIRECTION server listening on ${tls ? "https" : "http"}://${info.address}:${info.port}  (data in ${DATA_DIR})`),
);

sheet.start();
const backups = startBackupSchedule(db, join(DATA_DIR, "backups"));

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    console.log("stopping…");
    backups.stop();
    sheet.stop();
    server.close(() => { db.close(); process.exit(0); });
    setTimeout(() => { db.close(); process.exit(0); }, 2000).unref();
  });
}
