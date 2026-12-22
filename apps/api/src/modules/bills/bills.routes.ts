import {
  billDetailResponseSchema,
  billListResponseSchema,
  billParamsSchema,
  billResponseSchema,
  billVersionBodySchema,
  createBillBodySchema,
  deletedBillResponseSchema,
  payBillBodySchema,
  resumeBillBodySchema,
  updateBillBodySchema,
} from "@money-manager/shared";
import type { AwilixContainer } from "awilix";
import { type Request, Router } from "express";
import type { AppCradle } from "../../container.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { createRespond } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

// The error answers the bill routes share (DESIGN 9.1).
const answers = {
  invalid: { description: "Invalid name, amount, date, frequency or note (VALIDATION_ERROR)" },
  notFound: { description: "No such bill for this user (NOT_FOUND)" },
  stale: { description: "The bill changed on another device (STALE_RECORD)" },
  badCategory: { description: "Category missing, Lending, or not an expense one (RULE_VIOLATION)" },
  stateless: { description: "Not allowed in the bill's state (RULE_VIOLATION)" },
};

// The actions that send only the bill's version (DESIGN 4.7, 6.5).
const VERSION_ACTIONS = {
  skip: "Skip the current cycle: the next due date moves on and no transaction is made",
  undo: "Undo the most recent cycle; a payment's transaction is removed for good",
  pause: "Pause the bill: no reminders and never overdue",
} as const;

const actionAnswers = { 404: answers.notFound, 409: answers.stale, 422: answers.stateless };

registerRoute({
  method: "POST",
  path: "/api/v1/bills/{id}/pay",
  summary:
    "Pay the current cycle: saves the expense, records the cycle and moves the next due date on, all or nothing; a cycle already closed returns 409",
  auth: true,
  requestSchema: payBillBodySchema,
  responseSchema: billResponseSchema,
  additionalResponses: { 400: answers.invalid, ...actionAnswers },
});

for (const [action, summary] of Object.entries(VERSION_ACTIONS)) {
  registerRoute({
    method: "POST",
    path: `/api/v1/bills/{id}/${action}`,
    summary,
    auth: true,
    requestSchema: billVersionBodySchema,
    responseSchema: billResponseSchema,
    additionalResponses: actionAnswers,
  });
}

registerRoute({
  method: "POST",
  path: "/api/v1/bills/{id}/resume",
  summary: "Resume a paused bill on the next due date I choose, which also sets the day",
  auth: true,
  requestSchema: resumeBillBodySchema,
  responseSchema: billResponseSchema,
  additionalResponses: { 400: answers.invalid, ...actionAnswers },
});

registerRoute({
  method: "GET",
  path: "/api/v1/bills",
  summary: "All of the user's bills, next due first, each with its status today",
  auth: true,
  responseSchema: billListResponseSchema,
});

registerRoute({
  method: "POST",
  path: "/api/v1/bills",
  summary:
    "Create a bill; no categoryId means Bills; a retry with the same idempotencyKey returns the first one with 200",
  auth: true,
  requestSchema: createBillBodySchema,
  responseSchema: billResponseSchema,
  additionalResponses: {
    201: { description: "Created; the body is the same as for 200" },
    400: {
      description: "Invalid fields, or no categoryId while Bills was deleted (VALIDATION_ERROR)",
    },
    422: answers.badCategory,
  },
});

registerRoute({
  method: "GET",
  path: "/api/v1/bills/{id}",
  summary: "One bill with its cycle history, newest first",
  auth: true,
  responseSchema: billDetailResponseSchema,
  additionalResponses: { 404: answers.notFound },
});

registerRoute({
  method: "PATCH",
  path: "/api/v1/bills/{id}",
  summary: "Edit a bill; a new nextDueDate also becomes the remembered day of the month",
  auth: true,
  requestSchema: updateBillBodySchema,
  responseSchema: billResponseSchema,
  additionalResponses: {
    400: answers.invalid,
    404: answers.notFound,
    409: answers.stale,
    422: answers.badCategory,
  },
});

registerRoute({
  method: "DELETE",
  path: "/api/v1/bills/{id}",
  summary: "Delete a bill for good; its payment transactions become manual ones",
  auth: true,
  requestSchema: billVersionBodySchema,
  responseSchema: deletedBillResponseSchema,
  additionalResponses: { 404: answers.notFound, 409: answers.stale },
});

/** Bills HTTP routes under `/api/v1` (DESIGN 4.1, 6.5). */
export function createBillsRoutes(container: AwilixContainer<AppCradle>): Router {
  const router = Router();
  const { billsService, config, logger } = container.cradle;
  const respond = createRespond(config.NODE_ENV, logger);
  const idOf = (req: Request) => billParamsSchema.parse(req.params).id;

  router.get("/bills", async (req, res) => {
    const { userId } = getSessionUser(req);
    respond(res, billListResponseSchema, await billsService.listBills(userId));
  });

  // Bodies are parsed in each handler; a ZodError becomes 400 VALIDATION_ERROR (DESIGN 9.1).
  router.post("/bills", async (req, res) => {
    const { userId } = getSessionUser(req);
    const body = createBillBodySchema.parse(req.body);
    const { bill, created } = await billsService.createBill(userId, body);
    respond(res, billResponseSchema, bill, created ? 201 : 200);
  });

  router.get("/bills/:id", async (req, res) => {
    const { userId } = getSessionUser(req);
    respond(res, billDetailResponseSchema, await billsService.getBill(userId, idOf(req)));
  });

  router.patch("/bills/:id", async (req, res) => {
    const { userId } = getSessionUser(req);
    const body = updateBillBodySchema.parse(req.body);
    const updated = await billsService.updateBill(userId, idOf(req), body);
    respond(res, billResponseSchema, updated);
  });

  router.delete("/bills/:id", async (req, res) => {
    const { userId } = getSessionUser(req);
    const { version } = billVersionBodySchema.parse(req.body);
    const deleted = await billsService.deleteBill(userId, idOf(req), version);
    respond(res, deletedBillResponseSchema, deleted);
  });

  router.post("/bills/:id/pay", async (req, res) => {
    const { userId } = getSessionUser(req);
    const body = payBillBodySchema.parse(req.body);
    respond(res, billResponseSchema, await billsService.payBill(userId, idOf(req), body));
  });

  const versionActions = {
    skip: billsService.skipBill,
    undo: billsService.undoBill,
    pause: billsService.pauseBill,
  } satisfies Record<keyof typeof VERSION_ACTIONS, unknown>;
  for (const [action, run] of Object.entries(versionActions)) {
    router.post(`/bills/:id/${action}`, async (req, res) => {
      const { userId } = getSessionUser(req);
      const { version } = billVersionBodySchema.parse(req.body);
      respond(res, billResponseSchema, await run(userId, idOf(req), version));
    });
  }

  router.post("/bills/:id/resume", async (req, res) => {
    const { userId } = getSessionUser(req);
    const body = resumeBillBodySchema.parse(req.body);
    respond(res, billResponseSchema, await billsService.resumeBill(userId, idOf(req), body));
  });

  return router;
}
