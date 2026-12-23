import {
  backupFileSchema,
  deleteAccountBodySchema,
  deletedAccountResponseSchema,
  meResponseSchema,
  patchMeBodySchema,
} from "@money-manager/shared";
import type { AwilixContainer } from "awilix";
import { Router } from "express";
import type { AppCradle } from "../../container.js";
import { createRateLimit, HOURLY_RATE_LIMIT_WINDOW_MS } from "../../middleware/rate-limit.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { validate } from "../../middleware/validate.js";
import { createRespond, createRespondAttachment } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

registerRoute({
  method: "GET",
  path: "/api/v1/me",
  summary: "The signed-in user's name, email and profile settings",
  auth: true,
  responseSchema: meResponseSchema,
});

registerRoute({
  method: "PATCH",
  path: "/api/v1/me",
  summary:
    "Save the timezone and, optionally, the opening balance and its date; the first save finishes onboarding",
  auth: true,
  requestSchema: patchMeBodySchema,
  responseSchema: meResponseSchema,
  additionalResponses: {
    400: { description: "Invalid timezone, amount or date (VALIDATION_ERROR)" },
    409: { description: "The profile changed on another device (STALE_RECORD)" },
  },
});

registerRoute({
  method: "GET",
  path: "/api/v1/me/backup",
  summary:
    "Download everything as a JSON file named outgo-backup-YYYY-MM-DD.json; records lastBackupAt",
  auth: true,
  responseSchema: backupFileSchema,
  additionalResponses: {
    429: { description: "More than the hourly limit of backups (RATE_LIMITED)" },
  },
});

registerRoute({
  method: "DELETE",
  path: "/api/v1/me",
  summary:
    "Permanently delete the account and all its data; the body's confirmation must be exactly 'delete my account'",
  auth: true,
  requestSchema: deleteAccountBodySchema,
  responseSchema: deletedAccountResponseSchema,
  additionalResponses: {
    400: { description: "The confirmation phrase doesn't match (VALIDATION_ERROR)" },
    429: { description: "More than the hourly limit of attempts (RATE_LIMITED)" },
  },
});

/** Users HTTP routes under `/api/v1` (DESIGN 4.1, 6.5). */
export function createUsersRoutes(container: AwilixContainer<AppCradle>): Router {
  const router = Router();
  const { usersService, backupService, accountService, config, logger } = container.cradle;
  const respond = createRespond(config.NODE_ENV, logger);
  const respondAttachment = createRespondAttachment(config.NODE_ENV, logger);
  const hourly = (limit: number) =>
    createRateLimit({ windowMs: HOURLY_RATE_LIMIT_WINDOW_MS, limit });
  const backupLimit = hourly(config.RATE_LIMIT_BACKUP);
  const deleteAccountLimit = hourly(config.RATE_LIMIT_DELETE_ACCOUNT);

  router.get("/me", async (req, res) => {
    const { userId, identity } = getSessionUser(req);
    respond(res, meResponseSchema, await usersService.getMe(userId, identity));
  });

  router.patch("/me", validate({ body: patchMeBodySchema }), async (req, res) => {
    const { userId, identity } = getSessionUser(req);
    respond(res, meResponseSchema, await usersService.patchMe(userId, identity, req.body));
  });

  // FR-10.3, FR-10.4; tighter limit per user on top of the /api/v1 one (DESIGN 7.4, FR-10.10).
  router.get("/me/backup", backupLimit, async (req, res) => {
    const { userId } = getSessionUser(req);
    const { file, fileName } = await backupService.exportBackup(userId);
    respondAttachment(res, backupFileSchema, file, fileName);
  });

  // FR-10.12: the limit counts every attempt, a wrong phrase included (DESIGN 7.4).
  router.delete(
    "/me",
    deleteAccountLimit,
    validate({ body: deleteAccountBodySchema }),
    async (req, res) => {
      const { userId } = getSessionUser(req);
      await accountService.deleteAccount(userId);
      respond(res, deletedAccountResponseSchema, { deleted: true });
    },
  );

  return router;
}
