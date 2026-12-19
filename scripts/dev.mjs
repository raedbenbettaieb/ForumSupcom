// Runs the API server (PORT from .env, default 8080, restarts on change) and Vite (port
// 5173, proxies /api to it) together for development. Ctrl+C stops both.
import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

// The server reads .env itself; Vite needs the same port for its proxy.
const envPort = existsSync(".env") ? readFileSync(".env", "utf8").match(/^\s*PORT\s*=\s*(\d+)/m)?.[1] : null;
const PORT = process.env.PORT || envPort || "8080";
const onWindows = process.platform === "win32";
const children = [
  spawn(process.execPath, ["--watch", "--env-file-if-exists=.env", "server/index.js"], {
    stdio: "inherit",
    env: { ...process.env, PORT },
  }),
  spawn(onWindows ? "npx.cmd" : "npx", ["vite"], { stdio: "inherit", shell: onWindows, env: { ...process.env, API_PORT: PORT } }),
];

const stop = () => {
  children.forEach((c) => c.kill());
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
children.forEach((c) => c.on("exit", (code) => { if (code && code !== 0) stop(); }));
