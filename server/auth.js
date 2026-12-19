// Check-in team access: the password is checked against CHECKIN_PASSWORD_SHA256, then the
// team gets a signed, expiring token (HMAC with CHECKIN_TOKEN_SECRET). `env` is injectable
// so tests don't touch process.env.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { fail } from "./http.js";

const TOKEN_HOURS = 14;
const b64 = (buf) => Buffer.from(buf).toString("base64url");
const sign = (payload, env) => createHmac("sha256", env.CHECKIN_TOKEN_SECRET).update(payload).digest();

export const checkinConfigured = (env = process.env) => Boolean(env.CHECKIN_TOKEN_SECRET && env.CHECKIN_PASSWORD_SHA256);

export function passwordMatches(password, env = process.env) {
  const expected = Buffer.from(env.CHECKIN_PASSWORD_SHA256 || "", "hex");
  const given = createHash("sha256").update(String(password ?? "")).digest();
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function issueToken(env = process.env) {
  const payload = b64(JSON.stringify({ exp: Date.now() + TOKEN_HOURS * 3600_000 }));
  return `${payload}.${b64(sign(payload, env))}`;
}

export function tokenValid(token, env = process.env) {
  if (!checkinConfigured(env)) return false;
  const [payload, mac] = String(token || "").split(".");
  if (!payload || !mac) return false;
  const expected = sign(payload, env);
  const given = Buffer.from(mac, "base64url");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return false;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString()).exp > Date.now();
  } catch {
    return false;
  }
}

const bearer = (header) => String(header || "").replace(/^Bearer\s+/i, "");

// True when the request carries a valid team token (used where team access is optional).
export const teamFromRequest = (request, env = process.env) => tokenValid(bearer(request.headers.get("authorization")), env);

// For Hono handlers: an error Response when the request isn't from the team, else null.
export function requireTeam(c, env = process.env) {
  if (!checkinConfigured(env)) return fail(500, "Check-in isn't configured on the server.");
  return tokenValid(bearer(c.req.header("authorization")), env) ? null : fail(401, "Your check-in session has expired. Unlock the page again.");
}
