import { homeResponseSchema } from "@money-manager/shared";
import type { AwilixContainer } from "awilix";
import { Router } from "express";
import type { AppCradle } from "../../container.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { createRespond } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

registerRoute({
  method: "GET",
  path: "/api/v1/home",
  summary: "Home's figures: for now the overall balance",
  auth: true,
  responseSchema: homeResponseSchema,
});

/** Reports and Home HTTP routes under `/api/v1` (DESIGN 4.1, 6.5). */
export function createReportsRoutes(container: AwilixContainer<AppCradle>): Router {
  const router = Router();
  const { reportsService, config, logger } = container.cradle;
  const respond = createRespond(config.NODE_ENV, logger);

  router.get("/home", async (req, res) => {
    const { userId } = getSessionUser(req);
    respond(res, homeResponseSchema, await reportsService.getHome(userId));
  });

  return router;
}
