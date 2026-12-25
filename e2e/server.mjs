// Serves the production build for end-to-end tests (DESIGN 10.2): an in-memory MongoDB replica
// set, then the built API, which also serves the built web app, with the test sign-in route on.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";
import { MongoMemoryReplSet } from "mongodb-memory-server";

const PORT = process.env.E2E_PORT ?? "3100";
const mainPath = fileURLToPath(new URL("../apps/api/dist/main.js", import.meta.url));

const replSet = await MongoMemoryReplSet.create({
  replSet: { count: 1, storageEngine: "wiredTiger" },
});
await replSet.waitUntilRunning();

const api = spawn(process.execPath, [mainPath], {
  stdio: "inherit",
  env: {
    ...process.env,
    NODE_ENV: "test",
    PORT,
    APP_URL: `http://localhost:${PORT}`,
    LOG_LEVEL: "warn",
    MONGODB_URI: replSet.getUri(),
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    GOOGLE_CLIENT_ID: "e2e-not-used",
    GOOGLE_CLIENT_SECRET: "e2e-not-used",
    E2E_AUTH: "true",
    // Every page load checks the session, and all tests share one IP address (DESIGN 7.4).
    RATE_LIMIT_AUTH: "1000",
    RATE_LIMIT_API: "5000",
  },
});

// The API also exits when it is stopped here, which mustn't cut the database clean-up short.
let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  api.kill("SIGTERM");
  await replSet.stop();
  process.exit(code);
}

api.on("exit", (code) => void stop(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => void stop(0));
