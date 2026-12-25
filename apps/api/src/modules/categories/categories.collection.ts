import { ICON_COLOURS, ICON_NAMES, type IconLook, TEXT_LIMITS } from "@money-manager/shared";
import { idempotencyKeyIndex, RECORD_PROPERTIES, registerCollection } from "../../db/indexes.js";

export const CATEGORIES_COLLECTION = "categories";

/** Index names the repository translates into domain errors (DESIGN 9.6). */
export const CATEGORIES_NAME_INDEX = "userId_nameLower";
export const CATEGORIES_IDEMPOTENCY_INDEX = "userId_idempotencyKey";

/** How a category is stored (DESIGN 5.3). */
export type CategoryDocument = IconLook & {
  userId: string;
  name: string;
  nameLower: string;
  type: "expense" | "income" | "both";
  builtIn: boolean;
  /** Set by `POST /categories`; the defaults and older documents have none (DESIGN 6.4). */
  idempotencyKey?: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
};

const categoriesValidator = {
  bsonType: "object",
  required: [
    "userId",
    "name",
    "nameLower",
    "icon",
    "colour",
    "type",
    "builtIn",
    "createdAt",
    "updatedAt",
    "version",
  ],
  properties: {
    userId: { bsonType: "string", minLength: 1 },
    name: { bsonType: "string", minLength: 1, maxLength: TEXT_LIMITS.categoryName },
    nameLower: { bsonType: "string", minLength: 1 },
    icon: { enum: [...ICON_NAMES] },
    colour: { enum: [...ICON_COLOURS] },
    type: { enum: ["expense", "income", "both"] },
    builtIn: { bsonType: "bool" },
    ...RECORD_PROPERTIES,
  },
};

// Category names are unique per user, ignoring case (Spec Rule 5, DESIGN 5.4, 5.6), and a
// retried create can't make a second category (DESIGN 6.4).
registerCollection({
  name: CATEGORIES_COLLECTION,
  indexes: [
    { key: { userId: 1, nameLower: 1 }, options: { unique: true, name: CATEGORIES_NAME_INDEX } },
    idempotencyKeyIndex(CATEGORIES_IDEMPOTENCY_INDEX),
  ],
  validator: categoriesValidator,
});
