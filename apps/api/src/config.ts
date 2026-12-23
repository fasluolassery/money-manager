import { z } from "zod";

const configSchema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    APP_URL: z.string().url(),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
    MONGODB_URI: z.string().min(1),
    BETTER_AUTH_SECRET: z.string().min(32),
    GOOGLE_CLIENT_ID: z.string().min(1),
    GOOGLE_CLIENT_SECRET: z.string().min(1),
    RATE_LIMIT_API: z.coerce.number().int().positive().default(300),
    RATE_LIMIT_AUTH: z.coerce.number().int().positive().default(30),
    RATE_LIMIT_BACKUP: z.coerce.number().int().positive().default(10),
    RATE_LIMIT_DELETE_ACCOUNT: z.coerce.number().int().positive().default(3),
    /** Turns on the test-only sign-in route for end-to-end tests (DESIGN 10.2). */
    E2E_AUTH: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
  })
  // The test sign-in route skips Google, so it must never exist in production (DESIGN 10.2).
  .refine((config) => !(config.E2E_AUTH && config.NODE_ENV === "production"), {
    path: ["E2E_AUTH"],
    error: "E2E_AUTH can't be on in production",
  });

export type Config = z.infer<typeof configSchema>;

export function loadConfig(): Config {
  const result = configSchema.safeParse(process.env);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => issue.path.join(".")).join(", ");
    process.stderr.write(`Invalid or missing environment variable(s): ${fields}\n`);
    process.exit(1);
  }
  return result.data;
}
