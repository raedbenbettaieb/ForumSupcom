// Google Sheet mirror, for the panel (team only):
//   GET  /api/sheet/status -> { configured, pending, lastSuccess, lastError, lastAttempt }
//   POST /api/sheet/sync   -> { pushed, remaining, error? }
import { requireTeam } from "../auth.js";
import { json } from "../http.js";

export function sheetRoutes(app, { env, sheet }) {
  app.get("/api/sheet/status", (c) => requireTeam(c, env) || json(sheet.status()));
  app.post("/api/sheet/sync", async (c) => requireTeam(c, env) || json(await sheet.syncNow()));
}
