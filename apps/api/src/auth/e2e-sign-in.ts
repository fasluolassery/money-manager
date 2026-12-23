import type { AwilixContainer } from "awilix";
import type { TestHelpers } from "better-auth/plugins";
import { Router } from "express";
import type { AppCradle } from "../container.js";

/** The one user end-to-end tests sign in as (DESIGN 10.2). */
export const E2E_USER = { name: "E2E Tester", email: "e2e@example.com" } as const;

type E2eAuthContext = {
  test: TestHelpers;
  internalAdapter: { findUserByEmail: (email: string) => Promise<{ user: { id: string } } | null> };
};

/**
 * `POST /api/test/sign-in`: signs the browser in as the seeded test user, onboarded, so a test
 * starts on Home. Google can't be automated, so this stands in for it (DESIGN 10.2). `app.ts`
 * mounts it only when `E2E_AUTH=true`, which `config.ts` refuses in production.
 */
export function createE2eSignInRouter(container: AwilixContainer<AppCradle>): Router {
  const router = Router();
  const { auth, usersService } = container.cradle;

  router.post("/sign-in", async (_req, res) => {
    const context = (await auth.$context) as unknown as E2eAuthContext;
    const found = await context.internalAdapter.findUserByEmail(E2E_USER.email);
    const userId =
      found?.user.id ?? (await context.test.saveUser(context.test.createUser(E2E_USER))).id;
    await usersService.ensureProfile(userId);
    const me = await usersService.getMe(userId, E2E_USER);
    if (me.onboardedAt === null) {
      await usersService.patchMe(userId, E2E_USER, { version: me.version, timezone: me.timezone });
    }
    const { cookies } = await context.test.login({ userId });
    for (const { name, value, path, httpOnly, secure } of cookies) {
      // The value is already signed; send it as Better Auth would, without re-encoding.
      res.cookie(name, value, { path, httpOnly, secure, sameSite: "lax", encode: String });
    }
    res.status(204).end();
  });

  return router;
}
