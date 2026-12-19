// The one place the browser talks to the server (same origin, /api/*).
//   request(path, { method, body, team }) -> { ok, status, data }
// Throws NetworkError when the request didn't reach the server, the server is down (5xx)
// or it asks to come back later (429, 408): those are the cases the outbox retries. Other
// 4xx answers are definitive. `definitive429` keeps a 429 as an answer (the login form
// shows its message instead of retrying).
export class NetworkError extends Error {}

// A request with no answer after this long counts as "no connection" (retried later).
const TIMEOUT_MS = 20_000;
const timeout = () => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? { signal: AbortSignal.timeout(TIMEOUT_MS) } : {});

// The team's session token. Kept in localStorage so a tab closed by mistake at the door
// (or dropped by the phone to save memory) reopens unlocked, even with no network to log in
// again. The server stops accepting it after 14 hours; "Lock" removes it at once.
const TOKEN_KEY = "redirection-checkin-token";
export const teamToken = () => { try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY); } catch { return null; } };
export const setTeamToken = (t) => {
  try {
    sessionStorage.removeItem(TOKEN_KEY); // where earlier versions kept it
    t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);
  } catch { /* storage blocked */ }
};

export async function request(path, { method = "GET", body, team = false, definitive429 = false } = {}) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: {
        ...(body ? { "content-type": "application/json" } : {}),
        ...(team ? { authorization: `Bearer ${teamToken()}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      ...timeout(),
    });
  } catch {
    throw new NetworkError("No connection.");
  }
  if (response.status >= 500 || response.status === 408 || (response.status === 429 && !definitive429)) {
    throw new NetworkError("The server isn't answering right now.");
  }
  const data = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, data };
}

// Download a file the team is allowed to fetch (CSV, database copy).
export async function downloadTeamFile(path, filename) {
  let response;
  try {
    response = await fetch(path, { headers: { authorization: `Bearer ${teamToken()}` } });
  } catch {
    throw new NetworkError("No connection.");
  }
  if (!response.ok) throw new Error(response.status === 401 ? "Session expired." : "Download failed.");
  const url = URL.createObjectURL(await response.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
