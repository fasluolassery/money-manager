import {
  categoryListResponseSchema,
  categoryParamsSchema,
  categoryResponseSchema,
  createCategoryBodySchema,
  deleteCategoryBodySchema,
  deletedCategoryResponseSchema,
  updateCategoryBodySchema,
} from "@money-manager/shared";
import type { AwilixContainer } from "awilix";
import { Router } from "express";
import type { AppCradle } from "../../container.js";
import { getSessionUser } from "../../middleware/require-auth.js";
import { validate } from "../../middleware/validate.js";
import { createRespond } from "../../respond.js";
import { registerRoute } from "../../route-registry.js";

const notFound = { description: "No such category for this user (NOT_FOUND)" };
const stale = { description: "The category changed on another device (STALE_RECORD)" };

registerRoute({
  method: "GET",
  path: "/api/v1/categories",
  summary: "All of the user's categories, Lending included",
  auth: true,
  responseSchema: categoryListResponseSchema,
});

registerRoute({
  method: "POST",
  path: "/api/v1/categories",
  summary: "Create a category; a retry with the same idempotencyKey returns the first one with 200",
  auth: true,
  requestSchema: createCategoryBodySchema,
  responseSchema: categoryResponseSchema,
  additionalResponses: {
    201: { description: "Created; the body is the same as for 200" },
    400: { description: "Invalid name, icon, colour or type (VALIDATION_ERROR)" },
    409: { description: "The user already has a category with that name (CONFLICT)" },
  },
});

registerRoute({
  method: "PATCH",
  path: "/api/v1/categories/{id}",
  summary:
    "Rename, change the icon or colour, or change the type while the category has no transactions",
  auth: true,
  requestSchema: updateCategoryBodySchema,
  responseSchema: categoryResponseSchema,
  additionalResponses: {
    400: { description: "Invalid name, icon, colour or type (VALIDATION_ERROR)" },
    404: notFound,
    409: { description: "Name already taken (CONFLICT), or changed elsewhere (STALE_RECORD)" },
    422: {
      description: "Lending can't be renamed or retyped; type locked by use (RULE_VIOLATION)",
    },
  },
});

registerRoute({
  method: "DELETE",
  path: "/api/v1/categories/{id}",
  summary: "Delete a category; one in use moves its transactions to moveToCategoryId first",
  auth: true,
  requestSchema: deleteCategoryBodySchema,
  responseSchema: deletedCategoryResponseSchema,
  additionalResponses: {
    404: notFound,
    409: stale,
    422: { description: "Lending, or a missing or unsuitable moveToCategoryId (RULE_VIOLATION)" },
  },
});

/** Categories HTTP routes under `/api/v1` (DESIGN 4.1, 6.5). */
export function createCategoriesRoutes(container: AwilixContainer<AppCradle>): Router {
  const router = Router();
  const { categoriesService, config, logger } = container.cradle;
  const respond = createRespond(config.NODE_ENV, logger);

  router.get("/categories", async (req, res) => {
    const { userId } = getSessionUser(req);
    respond(res, categoryListResponseSchema, await categoriesService.listCategories(userId));
  });

  router.post("/categories", validate({ body: createCategoryBodySchema }), async (req, res) => {
    const { userId } = getSessionUser(req);
    const { category, created } = await categoriesService.createCategory(userId, req.body);
    respond(res, categoryResponseSchema, category, created ? 201 : 200);
  });

  router.patch(
    "/categories/:id",
    validate({ body: updateCategoryBodySchema }),
    async (req, res) => {
      const { userId } = getSessionUser(req);
      const { id } = categoryParamsSchema.parse(req.params);
      respond(
        res,
        categoryResponseSchema,
        await categoriesService.updateCategory(userId, id, req.body),
      );
    },
  );

  router.delete(
    "/categories/:id",
    validate({ body: deleteCategoryBodySchema }),
    async (req, res) => {
      const { userId } = getSessionUser(req);
      const { id } = categoryParamsSchema.parse(req.params);
      const deleted = await categoriesService.deleteCategory(userId, id, req.body);
      respond(res, deletedCategoryResponseSchema, deleted);
    },
  );

  return router;
}
