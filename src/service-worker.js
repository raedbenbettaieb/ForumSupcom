/* global __ASSETS__ */
// Service worker: keeps the site's own files on the device, so the entrance team's panel
// (and the site) still OPENS with no network: a phone that reloads the tab in the middle of
// the forum gets its panel back, with the data already stored on it.
//
// Deliberately small:
//   - build files under /assets/ (their names change with their content): from the device
//     when it has them, otherwise from the network;
//   - opening a page: from the network; if it does not answer within 4 s, the copy kept
//     from the last visit;
//   - everything else (the API, pictures, the video) is not touched.
// The build fills in the two placeholders below (see vite.config.js).
const VERSION = "__VERSION__";
const ASSETS = __ASSETS__;
const CACHE = `redirection-${VERSION}`;
const PAGES = ["/", "/checkin"];
const PAGE_TIMEOUT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS);
    for (const page of PAGES) {
      const response = await fetch(page, { cache: "no-store" });
      if (response.ok) await cache.put(page, response);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith("redirection-") && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

const pageFor = (pathname) => (pathname.replace(/\/+$/, "") === "/checkin" ? "/checkin" : "/");

async function openPage(request, url) {
  const cached = await (await caches.open(CACHE)).match(pageFor(url.pathname));
  if (!cached) return fetch(request);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PAGE_TIMEOUT_MS);
  try {
    const fresh = await fetch(request, { signal: controller.signal });
    return fresh.status >= 500 ? cached : fresh;
  } catch {
    return cached;
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (url.pathname.startsWith("/assets/")) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
  } else if (request.mode === "navigate" && !/\.[A-Za-z0-9]{2,5}$/.test(url.pathname)) {
    event.respondWith(openPage(request, url).catch(() => Response.error()));
  }
});
