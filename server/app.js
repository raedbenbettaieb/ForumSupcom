// The API as a Hono app, built from its dependencies so tests can run it in memory.
//   createApp({ db, env, sheet }) -> app   (app.request(...) in tests, app.fetch in the server)
import { Hono } from "hono";
import { registerRoute } from "./routes/register.js";
import { checkinRoutes } from "./routes/checkin.js";
import { sheetRoutes } from "./routes/sheet.js";
import { securityHeaders } from "./security.js";

export function createApp(ctx) {
  const app = new Hono();
  app.use("*", securityHeaders());
  app.onError((err, c) => {
    console.error(err);
    return c.json({ error: "Something went wrong on the server. Try again." }, 500);
  });
  // For monitoring and the container health check: answers only when the database does.
  app.get("/api/health", (c) => {
    ctx.db.prepare("SELECT 1").get();
    return c.json({ ok: true }, 200, { "cache-control": "no-store" });
  });
  registerRoute(app, ctx);
  checkinRoutes(app, ctx);
  sheetRoutes(app, ctx);
  return app;
}
