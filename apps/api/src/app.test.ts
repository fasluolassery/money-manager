import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pino from "pino";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp, gracefulShutdown } from "./app.js";
import type { Config } from "./config.js";
import { TEST_CONFIG as SHARED_TEST_CONFIG } from "./test-support/test-config.js";

const TEST_CONFIG: Config = { ...SHARED_TEST_CONFIG, NODE_ENV: "development" };

const SILENT_LOGGER = pino({ level: "silent" });
const OK_PING = { pingDb: async () => undefined };

let webDistPath: string;

beforeAll(() => {
  webDistPath = mkdtempSync(join(tmpdir(), "api-test-dist-"));
  mkdirSync(join(webDistPath, "assets"), { recursive: true });
  writeFileSync(join(webDistPath, "index.html"), "<!DOCTYPE html><html></html>");
  writeFileSync(join(webDistPath, "assets", "app-abc123.js"), "// js");
  writeFileSync(join(webDistPath, "assets", "large-abc123.js"), "// js\n".repeat(1_000));
  writeFileSync(join(webDistPath, "manifest.webmanifest"), "{}");
});

afterAll(() => {
  rmSync(webDistPath, { recursive: true, force: true });
});

function appUnderTest(config: Config = TEST_CONFIG, logger: pino.Logger = SILENT_LOGGER) {
  return createApp(config, logger, webDistPath, OK_PING);
}

describe("GET /api/health", () => {
  it("[FR-11.2] returns 200 with status ok", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("[FR-11.2] returns 503 when pingDb fails", async () => {
    const app = createApp(TEST_CONFIG, SILENT_LOGGER, webDistPath, {
      pingDb: async () => {
        throw new Error("db down");
      },
    });
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(503);
    expect(res.body).toEqual({ status: "unavailable" });
  });
});

describe("Security headers", () => {
  it("[FR-10.6] sets Content-Security-Policy with no inline scripts", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    const csp = res.headers["content-security-policy"] as string;
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self' 'unsafe-inline'");
    expect(csp).toContain("img-src 'self' data:");
    expect(csp).toContain("font-src 'self'");
    expect(csp).toContain("connect-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("object-src 'none'");
  });

  it("[FR-10.6] sets X-Content-Type-Options nosniff", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("[FR-10.6] sets Referrer-Policy", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    expect(res.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  });

  it("[FR-10.6] sets Permissions-Policy disabling camera, microphone, geolocation, payment", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    const pp = res.headers["permissions-policy"] as string;
    expect(pp).toContain("camera=()");
    expect(pp).toContain("microphone=()");
    expect(pp).toContain("geolocation=()");
    expect(pp).toContain("payment=()");
  });

  it("[FR-10.6] removes X-Powered-By", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("[FR-10.6] does not set HSTS in development", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    expect(res.headers["strict-transport-security"]).toBeUndefined();
  });

  it("[FR-10.6] sets HSTS only when NODE_ENV is production", async () => {
    const res = await request(appUnderTest({ ...TEST_CONFIG, NODE_ENV: "production" })).get(
      "/api/health",
    );
    const hsts = res.headers["strict-transport-security"] as string;
    expect(hsts).toContain("max-age=31536000");
    expect(hsts).toContain("includeSubDomains");
  });
});

describe("X-Request-Id", () => {
  it("[FR-10.6] includes X-Request-Id on every response", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    expect(res.headers["x-request-id"]).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});

describe("Cache-Control", () => {
  it("[FR-10.6] sets no-store on API responses", async () => {
    const res = await request(appUnderTest()).get("/api/health");
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("[FR-10.6] sets no-cache on index.html", async () => {
    const res = await request(appUnderTest()).get("/");
    expect(res.headers["cache-control"]).toBe("no-cache");
    expect(res.status).toBe(200);
  });

  it("[FR-10.6] sets immutable on hashed assets", async () => {
    const res = await request(appUnderTest()).get("/assets/app-abc123.js");
    expect(res.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(res.status).toBe(200);
  });

  it("[FR-10.6] sets max-age=86400 on icons and manifest", async () => {
    const res = await request(appUnderTest()).get("/manifest.webmanifest");
    expect(res.headers["cache-control"]).toBe("public, max-age=86400");
    expect(res.status).toBe(200);
  });
});

describe("Compression", () => {
  it("[FR-3.4] compresses the app's own files", async () => {
    const res = await request(appUnderTest())
      .get("/assets/large-abc123.js")
      .set("Accept-Encoding", "gzip");
    expect(res.headers["content-encoding"]).toBe("gzip");
    expect(res.headers["cache-control"]).toContain("immutable");
  });

  it("[FR-10.6] never compresses an API response", async () => {
    const app = createApp(TEST_CONFIG, SILENT_LOGGER, webDistPath, {
      ...OK_PING,
      registerApiRoutes: (api) => {
        api.get("/api/large", (_req, res) => {
          res.json({ text: "a".repeat(10_000) });
        });
      },
    });
    const res = await request(app).get("/api/large").set("Accept-Encoding", "gzip");
    expect(res.status).toBe(200);
    expect(res.headers["content-encoding"]).toBeUndefined();
  });
});

describe("SPA fallback", () => {
  it("[FR-11.2] returns index.html for non-api routes", async () => {
    const res = await request(appUnderTest()).get("/some/client/route");
    expect(res.status).toBe(200);
    expect(res.text).toContain("<!DOCTYPE html>");
    expect(res.headers["cache-control"]).toBe("no-cache");
  });

  it("[FR-11.2] does not serve index.html for unknown /api routes", async () => {
    const res = await request(appUnderTest()).get("/api/nonexistent");
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      success: false,
      error: { code: "NOT_FOUND" },
    });
  });
});

describe("Request logging", () => {
  it("[FR-10.11] logs method, path, status and duration without cookie or auth content", async () => {
    const lines: string[] = [];
    const dest: pino.DestinationStream = {
      write(line: string) {
        lines.push(line);
      },
    };
    const loggingLogger = pino({ level: "info" }, dest);
    const app = appUnderTest(TEST_CONFIG, loggingLogger);

    await request(app)
      .get("/api/health")
      .set("Cookie", "session=supersecret-value")
      .set("Authorization", "Bearer token-secret-value")
      .expect(200);

    expect(lines.length).toBeGreaterThan(0);
    const lastLine = lines[lines.length - 1] ?? "{}";
    const entry = JSON.parse(lastLine) as Record<string, unknown>;

    expect(String((entry.req as Record<string, unknown>).id)).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
    expect((entry.req as Record<string, unknown>).method).toBe("GET");
    expect((entry.req as Record<string, unknown>).url).toBe("/api/health");
    expect((entry.res as Record<string, unknown>).statusCode).toBe(200);
    expect(entry).toHaveProperty("responseTime");

    const logText = lines.join("\n");
    expect(logText).not.toContain("supersecret-value");
    expect(logText).not.toContain("token-secret-value");
  });

  it("[FR-10.11] logs the path without its query, which can hold a search or a sign-in code", async () => {
    const lines: string[] = [];
    const logger = pino({ level: "info" }, { write: (line: string) => void lines.push(line) });

    await request(appUnderTest(TEST_CONFIG, logger)).get("/api/v1/lending/people?q=Rahul");

    expect(JSON.parse(lines.at(-1) ?? "{}").req.url).toBe("/api/v1/lending/people");
    expect(lines.join("")).not.toContain("Rahul");
  });
});

describe("Graceful shutdown", () => {
  it("[FR-11.3] closes the server cleanly", async () => {
    const app = appUnderTest();
    const server = app.listen(0);
    const exitFn = vi.fn();

    await new Promise<void>((resolve) => {
      gracefulShutdown(server, SILENT_LOGGER, {
        exitFn: (code) => {
          exitFn(code);
          resolve();
        },
      });
    });

    expect(exitFn).toHaveBeenCalledWith(0);
  });
});
