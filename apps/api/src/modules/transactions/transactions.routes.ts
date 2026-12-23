import {
  createTransactionBodySchema,
  deletedTransactionResponseSchema,
  listTransactionFiltersQuerySchema,
  listTransactionsQuerySchema,
  payeeSuggestionsQuerySchema,
  payeeSuggestionsResponseSchema,
  type TransactionVersionBody,
  transactionListResponseSchema,
  transactionParamsSchema,
  transactionResponseSchema,
  transactionVersionBodySchema,
  trashedTransactionResponseSchema,
  trashListResponseSchema,
  updateTransactionBodySchema,
} from "@money-manager/shared";
import type { AwilixContainer } from "awilix";
import { type Request, Router } from "express";
import type { AppCradle } from "../../container.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { validate } from "../../middleware/validate.js";
import { createRespond } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

const notFound = { description: "No such transaction for this user (NOT_FOUND)" };
const invalid = {
  description: "Invalid amount, date, text, filter or cursor (VALIDATION_ERROR)",
};

registerRoute({
  method: "GET",
  path: "/api/v1/transactions",
  summary:
    "The user's transactions, newest first, excluding the Trash; cursor-paginated and filtered by dates, category and a search of note or payee",
  auth: true,
  querySchema: listTransactionFiltersQuerySchema,
  responseSchema: transactionListResponseSchema,
  additionalResponses: { 400: invalid },
});

registerRoute({
  method: "POST",
  path: "/api/v1/transactions",
  summary:
    "Create a manual transaction; a retry with the same idempotencyKey returns the first one with 200",
  auth: true,
  requestSchema: createTransactionBodySchema,
  responseSchema: transactionResponseSchema,
  additionalResponses: {
    201: { description: "Created; the body is the same as for 200" },
    400: invalid,
    422: { description: "Category missing, Lending, or of the other type (RULE_VIOLATION)" },
  },
});

registerRoute({
  method: "GET",
  path: "/api/v1/transactions/payees",
  summary:
    "Up to 10 distinct payees used before that start with q (ignoring case), most recently used first",
  auth: true,
  responseSchema: payeeSuggestionsResponseSchema,
  additionalResponses: { 400: { description: "q missing or too long (VALIDATION_ERROR)" } },
});

registerRoute({
  method: "GET",
  path: "/api/v1/transactions/{id}",
  summary: "One transaction",
  auth: true,
  responseSchema: transactionResponseSchema,
  additionalResponses: { 404: notFound },
});

registerRoute({
  method: "PATCH",
  path: "/api/v1/transactions/{id}",
  summary: "Edit a manual transaction; a new type needs a category of that type",
  auth: true,
  requestSchema: updateTransactionBodySchema,
  responseSchema: transactionResponseSchema,
  additionalResponses: {
    400: invalid,
    404: notFound,
    409: { description: "The transaction changed on another device (STALE_RECORD)" },
    422: { description: "Not a manual transaction, or the category doesn't fit (RULE_VIOLATION)" },
  },
});

const stale = { description: "The transaction changed on another device (STALE_RECORD)" };

registerRoute({
  method: "GET",
  path: "/api/v1/transactions/trash",
  summary: "The Trash, newest deletion first; cursor-paginated",
  auth: true,
  responseSchema: trashListResponseSchema,
  additionalResponses: { 400: invalid },
});

registerRoute({
  method: "DELETE",
  path: "/api/v1/transactions/{id}",
  summary: "Move a manual transaction to the Trash",
  auth: true,
  requestSchema: transactionVersionBodySchema,
  responseSchema: trashedTransactionResponseSchema,
  additionalResponses: {
    404: notFound,
    409: stale,
    422: { description: "Not a manual transaction (RULE_VIOLATION)" },
  },
});

registerRoute({
  method: "POST",
  path: "/api/v1/transactions/{id}/restore",
  summary: "Restore a transaction from the Trash, unchanged",
  auth: true,
  requestSchema: transactionVersionBodySchema,
  responseSchema: transactionResponseSchema,
  additionalResponses: {
    404: notFound,
    409: stale,
    422: { description: "Not in the Trash (RULE_VIOLATION)" },
  },
});

registerRoute({
  method: "DELETE",
  path: "/api/v1/transactions/{id}/permanent",
  summary: "Delete a transaction in the Trash permanently",
  auth: true,
  requestSchema: transactionVersionBodySchema,
  responseSchema: deletedTransactionResponseSchema,
  additionalResponses: {
    404: notFound,
    409: stale,
    422: { description: "Not in the Trash (RULE_VIOLATION)" },
  },
});

/**
 * The Trash routes (DESIGN 6.5). `/transactions/trash` is mounted before `/transactions/:id`,
 * so it's never mistaken for an id.
 */
function createTrashRoutes(container: AwilixContainer<AppCradle>): Router {
  const router = Router();
  const { transactionsTrashService: trash, config, logger } = container.cradle;
  const respond = createRespond(config.NODE_ENV, logger);
  const versionBody = validate({ body: transactionVersionBodySchema });
  const target = (req: Request) => ({
    userId: getSessionUser(req).userId,
    id: transactionParamsSchema.parse(req.params).id,
    version: (req.body as TransactionVersionBody).version,
  });

  router.get("/transactions/trash", async (req, res) => {
    const { userId } = getSessionUser(req);
    const query = listTransactionsQuerySchema.parse(req.query);
    respond(res, trashListResponseSchema, await trash.listTrash(userId, query));
  });

  router.delete("/transactions/:id", versionBody, async (req, res) => {
    const { userId, id, version } = target(req);
    respond(res, trashedTransactionResponseSchema, await trash.moveToTrash(userId, id, version));
  });

  router.post("/transactions/:id/restore", versionBody, async (req, res) => {
    const { userId, id, version } = target(req);
    respond(res, transactionResponseSchema, await trash.restore(userId, id, version));
  });

  router.delete("/transactions/:id/permanent", versionBody, async (req, res) => {
    const { userId, id, version } = target(req);
    const deleted = await trash.deletePermanently(userId, id, version);
    respond(res, deletedTransactionResponseSchema, deleted);
  });

  return router;
}

/** Transactions HTTP routes under `/api/v1` (DESIGN 4.1, 6.5). */
export function createTransactionsRoutes(container: AwilixContainer<AppCradle>): Router {
  const router = Router();
  const { transactionsService, config, logger } = container.cradle;
  const respond = createRespond(config.NODE_ENV, logger);
  router.use(createTrashRoutes(container));

  router.get("/transactions", async (req, res) => {
    const { userId } = getSessionUser(req);
    // Express 5 re-reads `req.query` on every access, so the parsed query is kept here.
    const query = listTransactionFiltersQuerySchema.parse(req.query);
    respond(
      res,
      transactionListResponseSchema,
      await transactionsService.listTransactions(userId, query),
    );
  });

  router.post(
    "/transactions",
    validate({ body: createTransactionBodySchema }),
    async (req, res) => {
      const { userId } = getSessionUser(req);
      const { transaction, created } = await transactionsService.createTransaction(
        userId,
        req.body,
      );
      respond(res, transactionResponseSchema, transaction, created ? 201 : 200);
    },
  );

  // Before `/transactions/:id`, so "payees" is never read as an id (DESIGN 6.5).
  router.get("/transactions/payees", async (req, res) => {
    const { userId } = getSessionUser(req);
    const { q } = payeeSuggestionsQuerySchema.parse(req.query);
    respond(
      res,
      payeeSuggestionsResponseSchema,
      await transactionsService.suggestPayees(userId, q),
    );
  });

  router.get("/transactions/:id", async (req, res) => {
    const { userId } = getSessionUser(req);
    const { id } = transactionParamsSchema.parse(req.params);
    respond(res, transactionResponseSchema, await transactionsService.getTransaction(userId, id));
  });

  router.patch(
    "/transactions/:id",
    validate({ body: updateTransactionBodySchema }),
    async (req, res) => {
      const { userId } = getSessionUser(req);
      const { id } = transactionParamsSchema.parse(req.params);
      const updated = await transactionsService.updateTransaction(userId, id, req.body);
      respond(res, transactionResponseSchema, updated);
    },
  );

  return router;
}
