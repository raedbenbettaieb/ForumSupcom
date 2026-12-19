// Protection around the API: response headers, who is calling, and rate limits.
// Everything is in memory (one process) and injectable, so tests can drive the clock.

// Sent with every response. The Content-Security-Policy only matters on the HTML pages but
// is harmless elsewhere. The site loads its own scripts only; styles are inline in the
// components; fonts come from Google Fonts; the Venue section embeds a Google map.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "frame-src https://www.google.com https://maps.google.com",
  "frame-ancestors 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

export const SECURITY_HEADERS = {
  "content-security-policy": CSP,
  "x-content-type-options": "nosniff",
  "x-frame-options": "SAMEORIGIN",
  "referrer-policy": "strict-origin-when-cross-origin",
  "permissions-policy": "camera=(self), microphone=(), geolocation=(), payment=(), usb=()",
  "cross-origin-opener-policy": "same-origin",
};

// Hono middleware: add the headers to whatever the route answered.
export const securityHeaders = () => async (c, next) => {
  await next();
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!c.res.headers.has(name)) c.res.headers.set(name, value);
  }
};

// The caller's address. Behind the reverse proxy (TRUST_PROXY=1) it is the address the
// proxy saw; the header is ignored otherwise, since anyone could forge it.
export function clientIp(c, env = process.env) {
  if (env.TRUST_PROXY === "1") {
    const real = c.req.header("x-real-ip");
    if (real) return real.trim();
    const forwarded = c.req.header("x-forwarded-for");
    if (forwarded) return forwarded.split(",").pop().trim();
  }
  return c.env?.incoming?.socket?.remoteAddress || "local";
}

// Counts events per key over a sliding window.
//   const limit = rateLimiter({ windowMs, max });
//   limit.blocked(key) -> seconds to wait (0 = allowed)     limit.hit(key) -> count it
export function rateLimiter({ windowMs, max, now = Date.now }) {
  const hits = new Map(); // key -> timestamps, oldest first
  const fresh = (key) => {
    const cutoff = now() - windowMs;
    const list = (hits.get(key) || []).filter((t) => t > cutoff);
    if (list.length) hits.set(key, list); else hits.delete(key);
    return list;
  };
  // Forget idle keys now and then, so the map cannot grow without bound.
  const sweep = setInterval(() => { for (const key of [...hits.keys()]) fresh(key); }, Math.max(windowMs, 60_000));
  sweep.unref?.();
  return {
    blocked(key) {
      const list = fresh(key);
      return list.length >= max ? Math.max(1, Math.ceil((list[0] + windowMs - now()) / 1000)) : 0;
    },
    hit(key) {
      const list = fresh(key);
      list.push(now());
      hits.set(key, list);
    },
    stop() { clearInterval(sweep); },
  };
}
