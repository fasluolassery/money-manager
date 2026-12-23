import { randomUUID } from "node:crypto";
import { type AwilixContainer, asValue } from "awilix";
import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import type { Application } from "express";
import pino from "pino";
import { createApp } from "../app.js";
import { buildAuthOptions } from "../auth/auth.js";
import { type AuthCore, createAuthAdapter } from "../auth/auth-adapter.js";
import type { Clock } from "../clock.js";
import type { Config } from "../config.js";
import { type AppCradle, createAppContainer } from "../container.js";
import { connectDb, type DbHandle } from "../db/client.js";
import { ensureIndexes } from "../db/indexes.js";
import { createTempWebDist } from "./api-app.js";
import { getMemoryMongoUri } from "./mongo-memory.js";
import { TEST_CONFIG } from "./test-config.js";

export type SignedInUser = {
  userId: string;
  /** Value for a `Cookie` request header. */
  cookie: string;
  sessionToken: string;
};

export type AuthTestContext = {
  app: Application;
  db: DbHandle;
  config: Config;
  /** The app's container, for tests that call a service directly. */
  container: AwilixContainer<AppCradle>;
  /** Creates a user with a valid session, as Google sign-in would (DESIGN 10.8). */
  signIn: () => Promise<SignedInUser>;
  /** Another session for a user who already signed in, as from a second device. */
  signInAgain: (userId: string) => Promise<SignedInUser>;
  /**
   * Creates a user through Better Auth's own create path, so its after-user-created hook
   * runs, without a session (DESIGN 7.2).
   */
  createUser: () => Promise<{ userId: string }>;
  close: () => Promise<void>;
};

/**
 * The full app (container, Better Auth, `/api/v1` chain) on a fresh in-memory database.
 * Only Google is faked: Better Auth's test-only `testUtils` plugin creates the user and
 * session that a Google sign-in would, with a real signed cookie. `failingAuth` replaces
 * Better Auth for tests of how its failures reach the user (DESIGN 9.6).
 */
export async function createAuthTestContext(
  overrides: Partial<Config> = {},
  failingAuth?: AuthCore,
  options: {
    clock?: Clock;
    /** Replaces registrations before the app is built, e.g. a repository that fails mid-way. */
    register?: (container: AwilixContainer<AppCradle>, db: DbHandle) => void;
    /**
     * Turns Better Auth's own Origin check back on. It skips that check when it sees a test run,
     * so tests of `/api/auth/*` from another site need it, as production always has it.
     */
    authOriginCheck?: boolean;
  } = {},
): Promise<AuthTestContext> {
  const uri = await getMemoryMongoUri();
  const db = await connectDb(uri, `t_${randomUUID().replaceAll("-", "")}`);
  await ensureIndexes(db.db);
  const config: Config = { ...TEST_CONFIG, MONGODB_URI: uri, ...overrides };
  const logger = pino({ level: "silent" });
  const container = createAppContainer({ config, logger, dbHandle: db });
  if (options.clock !== undefined) container.register({ clock: asValue(options.clock) });
  options.register?.(container, db);
  // Same options as production, including the hook that runs `ensureProfile` (DESIGN 7.2).
  const authOptions = buildAuthOptions({
    config,
    logger,
    db: db.db,
    mongoClient: db.client,
    onUserCreated: (userId) => container.cradle.usersService.ensureProfile(userId),
  });
  const testAuth = betterAuth({
    ...authOptions,
    advanced: {
      ...authOptions.advanced,
      ...(options.authOriginCheck === true ? { disableOriginCheck: false } : {}),
    },
    plugins: [testUtils()],
  });
  container.register({
    authAdapter: asValue(createAuthAdapter({ auth: failingAuth ?? testAuth })),
  });
  const app = createApp(config, logger, createTempWebDist(), {
    pingDb: () => db.ping(),
    container,
  });

  async function signInAgain(userId: string): Promise<SignedInUser> {
    const { test } = await testAuth.$context;
    const { cookies, token } = await test.login({ userId });
    const cookie = cookies.map(({ name, value }) => `${name}=${value}`).join("; ");
    return { userId, cookie, sessionToken: token };
  }

  async function signIn(): Promise<SignedInUser> {
    const { test } = await testAuth.$context;
    const user = await test.saveUser(test.createUser());
    return signInAgain(user.id);
  }

  async function createUser(): Promise<{ userId: string }> {
    const { internalAdapter, test } = await testAuth.$context;
    const { name, email } = test.createUser();
    const user = await internalAdapter.createUser(
      { name, email, emailVerified: true },
      { method: "oauth", oauth: { providerId: "google" } },
    );
    return { userId: user.id };
  }

  return {
    app,
    db,
    config,
    container,
    signIn,
    signInAgain,
    createUser,
    close: () => db.close(),
  };
}
