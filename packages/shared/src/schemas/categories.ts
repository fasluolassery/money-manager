import { z } from "zod";
import {
  categoryIdSchema,
  categoryNameSchema,
  iconColourSchema,
  iconNameSchema,
  idempotencyKeySchema,
  idSchema,
  versionSchema,
} from "./common.js";

/** The types a user's own category can have (FR-5.2); only built-in Lending is "both". */
export const USER_CATEGORY_TYPES = ["expense", "income"] as const;
export const CATEGORY_TYPES = [...USER_CATEGORY_TYPES, "both"] as const;
export const userCategoryTypeSchema = z.enum(USER_CATEGORY_TYPES);
export type UserCategoryType = z.infer<typeof userCategoryTypeSchema>;

/** `POST /categories` body (FR-5.5): name, icon, colour and type. */
export const createCategoryBodySchema = z
  .object({
    name: categoryNameSchema,
    icon: iconNameSchema,
    colour: iconColourSchema,
    type: userCategoryTypeSchema,
    idempotencyKey: idempotencyKeySchema.optional(),
  })
  .strict();

/** `PATCH /categories/:id` body: rename, new icon or colour, or a new type while unused (FR-5.7). */
export const updateCategoryBodySchema = z
  .object({
    version: versionSchema,
    name: categoryNameSchema.optional(),
    icon: iconNameSchema.optional(),
    colour: iconColourSchema.optional(),
    type: userCategoryTypeSchema.optional(),
  })
  .strict();

/** `DELETE /categories/:id` body: a category in use needs one to move its transactions to (FR-5.8). */
export const deleteCategoryBodySchema = z
  .object({ version: versionSchema, moveToCategoryId: categoryIdSchema.optional() })
  .strict();

export const categoryParamsSchema = z.object({ id: categoryIdSchema }).strict();

/** One category as the API returns it (DESIGN 6.6): no `userId`, `nameLower` or retry key. */
export const categoryResponseSchema = z.object({
  id: idSchema,
  name: z.string(),
  icon: iconNameSchema,
  colour: iconColourSchema,
  type: z.enum(CATEGORY_TYPES),
  builtIn: z.boolean(),
  version: versionSchema,
});

/** All of the user's categories; a small list, so it isn't paginated (DESIGN 6.3). */
export const categoryListResponseSchema = z.array(categoryResponseSchema);

/** What deleting a category returns: the id that's gone. */
export const deletedCategoryResponseSchema = z.object({ id: idSchema });

export type CreateCategoryBody = z.infer<typeof createCategoryBodySchema>;
export type UpdateCategoryBody = z.infer<typeof updateCategoryBodySchema>;
export type DeleteCategoryBody = z.infer<typeof deleteCategoryBodySchema>;
export type CategoryResponse = z.infer<typeof categoryResponseSchema>;
export type DeletedCategoryResponse = z.infer<typeof deletedCategoryResponseSchema>;
