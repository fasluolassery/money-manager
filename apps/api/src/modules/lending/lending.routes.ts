import {
  createLendingBodySchema,
  createRepaymentBodySchema,
  deletedLendingResponseSchema,
  lendingListQuerySchema,
  lendingListResponseSchema,
  lendingParamsSchema,
  lendingPeopleQuerySchema,
  lendingPeopleResponseSchema,
  lendingResponseSchema,
  lendingVersionBodySchema,
  repaymentParamsSchema,
  updateLendingBodySchema,
  updateRepaymentBodySchema,
} from "@money-manager/shared";
import { type Request, Router } from "express";
import type { AppCradle } from "../../container.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { createRespond } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

const notFound = { description: "No such lending record for this user (NOT_FOUND)" };
const stale = { description: "The record changed on another device (STALE_RECORD)" };

registerRoute({
  method: "GET",
  path: "/api/v1/lending",
  summary:
    "The user's lending records, newest first; filter by direction and by open (overdue included) or settled",
  auth: true,
  responseSchema: lendingListResponseSchema,
  additionalResponses: { 400: { description: "Unknown direction or status (VALIDATION_ERROR)" } },
});

registerRoute({
  method: "GET",
  path: "/api/v1/lending/people",
  summary: "Names used on earlier records that start with q, most recent first, at most 10",
  auth: true,
  responseSchema: lendingPeopleResponseSchema,
  additionalResponses: { 400: { description: "q missing or too long (VALIDATION_ERROR)" } },
});

registerRoute({
  method: "POST",
  path: "/api/v1/lending",
  summary:
    "Create a record and its Lending transaction together; a retry with the same idempotencyKey returns the first one with 200",
  auth: true,
  requestSchema: createLendingBodySchema,
  responseSchema: lendingResponseSchema,
  additionalResponses: {
    201: { description: "Created; the body is the same as for 200" },
    400: { description: "Invalid fields, a future date or a due date before the date" },
  },
});

registerRoute({
  method: "GET",
  path: "/api/v1/lending/{id}",
  summary: "One record with its repayments",
  auth: true,
  responseSchema: lendingResponseSchema,
  additionalResponses: { 404: notFound },
});

registerRoute({
  method: "PATCH",
  path: "/api/v1/lending/{id}",
  summary: "Edit a record; its transaction follows",
  auth: true,
  requestSchema: updateLendingBodySchema,
  responseSchema: lendingResponseSchema,
  additionalResponses: {
    400: { description: "Invalid fields, a future date or a due date before the date" },
    404: notFound,
    409: stale,
    422: { description: "Amount below what's repaid, or direction changed with repayments" },
  },
});

registerRoute({
  method: "DELETE",
  path: "/api/v1/lending/{id}",
  summary: "Delete a record for good with its repayments and all their transactions",
  auth: true,
  requestSchema: lendingVersionBodySchema,
  responseSchema: deletedLendingResponseSchema,
  additionalResponses: { 404: notFound, 409: stale },
});

const repaymentAnswers = {
  400: { description: "Invalid amount or a future date (VALIDATION_ERROR)" },
  404: { description: "No such record or repayment for this user (NOT_FOUND)" },
  409: stale,
  422: { description: "More than the amount remaining (RULE_VIOLATION)" },
};

registerRoute({
  method: "POST",
  path: "/api/v1/lending/{id}/repayments",
  summary:
    "Add a repayment and its transaction; repaying the rest settles the record; a retry with the same idempotencyKey returns the record with 200",
  auth: true,
  requestSchema: createRepaymentBodySchema,
  responseSchema: lendingResponseSchema,
  additionalResponses: {
    201: { description: "Added; the body is the record" },
    ...repaymentAnswers,
  },
});

registerRoute({
  method: "PATCH",
  path: "/api/v1/lending/{id}/repayments/{repaymentId}",
  summary: "Edit a repayment and its transaction; settled follows the new amount",
  auth: true,
  requestSchema: updateRepaymentBodySchema,
  responseSchema: lendingResponseSchema,
  additionalResponses: repaymentAnswers,
});

registerRoute({
  method: "DELETE",
  path: "/api/v1/lending/{id}/repayments/{repaymentId}",
  summary: "Delete a repayment and its transaction; a settled record opens again",
  auth: true,
  requestSchema: lendingVersionBodySchema,
  responseSchema: lendingResponseSchema,
  additionalResponses: { 404: repaymentAnswers[404], 409: stale },
});

/** Lending HTTP routes under `/api/v1` (DESIGN 4.1, 6.5); `/lending/people` comes before `/:id`. */
export function createLendingRoutes({ cradle }: { cradle: AppCradle }): Router {
  const router = Router();
  const { lendingService, config, logger } = cradle;
  const respond = createRespond(config.NODE_ENV, logger);
  const idOf = (req: Request) => lendingParamsSchema.parse(req.params).id;
  const userOf = (req: Request) => getSessionUser(req).userId;

  // Queries and bodies are parsed here; a ZodError becomes 400 VALIDATION_ERROR (DESIGN 9.1).
  router.get("/lending", async (req, res) => {
    const query = lendingListQuerySchema.parse(req.query);
    respond(res, lendingListResponseSchema, await lendingService.listRecords(userOf(req), query));
  });

  router.get("/lending/people", async (req, res) => {
    const { q } = lendingPeopleQuerySchema.parse(req.query);
    respond(res, lendingPeopleResponseSchema, await lendingService.suggestPeople(userOf(req), q));
  });

  router.post("/lending", async (req, res) => {
    const body = createLendingBodySchema.parse(req.body);
    const { record, created } = await lendingService.createRecord(userOf(req), body);
    respond(res, lendingResponseSchema, record, created ? 201 : 200);
  });

  router.get("/lending/:id", async (req, res) => {
    respond(res, lendingResponseSchema, await lendingService.getRecord(userOf(req), idOf(req)));
  });

  router.patch("/lending/:id", async (req, res) => {
    const body = updateLendingBodySchema.parse(req.body);
    const updated = await lendingService.updateRecord(userOf(req), idOf(req), body);
    respond(res, lendingResponseSchema, updated);
  });

  router.delete("/lending/:id", async (req, res) => {
    const { version } = lendingVersionBodySchema.parse(req.body);
    const deleted = await lendingService.deleteRecord(userOf(req), idOf(req), version);
    respond(res, deletedLendingResponseSchema, deleted);
  });

  router.post("/lending/:id/repayments", async (req, res) => {
    const body = createRepaymentBodySchema.parse(req.body);
    const { record, created } = await lendingService.addRepayment(userOf(req), idOf(req), body);
    respond(res, lendingResponseSchema, record, created ? 201 : 200);
  });

  router.patch("/lending/:id/repayments/:repaymentId", async (req, res) => {
    const ids = repaymentParamsSchema.parse(req.params);
    const body = updateRepaymentBodySchema.parse(req.body);
    respond(res, lendingResponseSchema, await lendingService.editRepayment(userOf(req), ids, body));
  });

  router.delete("/lending/:id/repayments/:repaymentId", async (req, res) => {
    const ids = repaymentParamsSchema.parse(req.params);
    const { version } = lendingVersionBodySchema.parse(req.body);
    const record = await lendingService.deleteRepayment(userOf(req), ids, version);
    respond(res, lendingResponseSchema, record);
  });

  return router;
}
