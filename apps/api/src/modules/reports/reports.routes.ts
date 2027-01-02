import {
  homeResponseSchema,
  reportsComparisonQuerySchema,
  reportsComparisonResponseSchema,
  reportsSummaryQuerySchema,
  reportsSummaryResponseSchema,
  reportsTrendQuerySchema,
  reportsTrendResponseSchema,
} from "@money-manager/shared";
import type { AwilixContainer } from "awilix";
import { Router } from "express";
import type { AppCradle } from "../../container.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { createRespond } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

const lendingNote = "includeLending=false leaves out Lending transactions (default true)";

registerRoute({
  method: "GET",
  path: "/api/v1/home",
  summary:
    "Home: the overall balance, this month's spent, income and top categories, the newest transactions, the bills upcoming or overdue today, overdue lending records, and the spending of this month, this week and today",
  auth: true,
  responseSchema: homeResponseSchema,
});

registerRoute({
  method: "GET",
  path: "/api/v1/reports/summary",
  summary: `A month's spent, income, left over and spending per category; ?month=YYYY-MM; ${lendingNote}`,
  auth: true,
  responseSchema: reportsSummaryResponseSchema,
  additionalResponses: {
    400: {
      description: "Month missing, invalid or outside firstMonth–lastMonth (VALIDATION_ERROR)",
    },
  },
});

registerRoute({
  method: "GET",
  path: "/api/v1/reports/trend",
  summary: `Spending per month, oldest first, ending this month; ?months=1–12 (default 6); ${lendingNote}`,
  auth: true,
  responseSchema: reportsTrendResponseSchema,
  additionalResponses: { 400: { description: "months outside 1–12 (VALIDATION_ERROR)" } },
});

registerRoute({
  method: "GET",
  path: "/api/v1/reports/comparison",
  summary: `Per-category spending against the month before, same date range; ?month=YYYY-MM; ${lendingNote}`,
  auth: true,
  responseSchema: reportsComparisonResponseSchema,
  additionalResponses: { 400: { description: "Month missing or invalid (VALIDATION_ERROR)" } },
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

  // Express 5 re-reads `req.query` on every access, so each route parses it once here.
  router.get("/reports/summary", async (req, res) => {
    const { userId } = getSessionUser(req);
    const query = reportsSummaryQuerySchema.parse(req.query);
    respond(res, reportsSummaryResponseSchema, await reportsService.getSummary(userId, query));
  });

  router.get("/reports/trend", async (req, res) => {
    const { userId } = getSessionUser(req);
    const query = reportsTrendQuerySchema.parse(req.query);
    respond(res, reportsTrendResponseSchema, await reportsService.getTrend(userId, query));
  });

  router.get("/reports/comparison", async (req, res) => {
    const { userId } = getSessionUser(req);
    const query = reportsComparisonQuerySchema.parse(req.query);
    respond(
      res,
      reportsComparisonResponseSchema,
      await reportsService.getComparison(userId, query),
    );
  });

  return router;
}
