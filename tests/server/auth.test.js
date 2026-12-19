import { expect, it } from "vitest";
import { createHash } from "node:crypto";
import { checkinConfigured, issueToken, passwordMatches, teamFromRequest, tokenValid } from "../../server/auth.js";

const env = { CHECKIN_PASSWORD_SHA256: createHash("sha256").update("open sesame").digest("hex"), CHECKIN_TOKEN_SECRET: "s3cret" };

it("checks the password and round-trips a token", () => {
  expect(checkinConfigured(env)).toBe(true);
  expect(checkinConfigured({})).toBe(false);
  expect(passwordMatches("open sesame", env)).toBe(true);
  expect(passwordMatches("nope", env)).toBe(false);
  const t = issueToken(env);
  expect(tokenValid(t, env)).toBe(true);
  expect(tokenValid(t + "x", env)).toBe(false);
  expect(tokenValid(t, { ...env, CHECKIN_TOKEN_SECRET: "other" })).toBe(false);
  expect(tokenValid("", env)).toBe(false);
});

it("reads the team token from a request", () => {
  const t = issueToken(env);
  expect(teamFromRequest(new Request("http://x/", { headers: { authorization: `Bearer ${t}` } }), env)).toBe(true);
  expect(teamFromRequest(new Request("http://x/"), env)).toBe(false);
});
