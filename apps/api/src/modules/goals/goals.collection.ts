import {
  CURRENCY,
  ICON_COLOURS,
  ICON_NAMES,
  type IconLook,
  MAX_AMOUNT_PAISE,
  TEXT_LIMITS,
} from "@money-manager/shared";
import type { ObjectId } from "../../db/client.js";
import { idempotencyKeyIndex, RECORD_PROPERTIES, registerCollection } from "../../db/indexes.js";

export const GOALS_COLLECTION = "goals";
export const GOALS_IDEMPOTENCY_INDEX = "userId_idempotencyKey";

const DATE_PATTERN = "^\\d{4}-\\d{2}-\\d{2}$";
const amountProperty = { bsonType: ["int", "long"], minimum: 1, maximum: MAX_AMOUNT_PAISE };

/** One contribution, embedded in its goal (DESIGN 5.3). */
export type ContributionDocument = {
  _id: ObjectId;
  amount: number;
  date: string;
  idempotencyKey: string | null;
};

/** How a goal is stored (DESIGN 5.3). */
export type GoalDocument = IconLook & {
  userId: string;
  name: string;
  targetAmount: number;
  currency: typeof CURRENCY;
  deadline: string | null;
  contributions: ContributionDocument[];
  completedAt: Date | null;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
};

// Indexes from DESIGN 5.4: active and completed lists, and retried creates.
registerCollection({
  name: GOALS_COLLECTION,
  indexes: [
    { key: { userId: 1, completedAt: 1 }, options: { name: "userId_completedAt" } },
    idempotencyKeyIndex(GOALS_IDEMPOTENCY_INDEX),
  ],
  validator: {
    bsonType: "object",
    required: [
      "userId",
      "name",
      "targetAmount",
      "currency",
      "deadline",
      "icon",
      "colour",
      "contributions",
      "completedAt",
      "createdAt",
      "updatedAt",
      "version",
    ],
    properties: {
      userId: { bsonType: "string", minLength: 1 },
      name: { bsonType: "string", minLength: 1, maxLength: TEXT_LIMITS.goalName },
      targetAmount: amountProperty,
      currency: { enum: [CURRENCY] },
      deadline: { bsonType: ["string", "null"], pattern: DATE_PATTERN },
      icon: { enum: [...ICON_NAMES] },
      colour: { enum: [...ICON_COLOURS] },
      contributions: {
        bsonType: "array",
        items: {
          bsonType: "object",
          required: ["_id", "amount", "date", "idempotencyKey"],
          properties: {
            _id: { bsonType: "objectId" },
            amount: amountProperty,
            date: { bsonType: "string", pattern: DATE_PATTERN },
            idempotencyKey: { bsonType: ["string", "null"] },
          },
        },
      },
      completedAt: { bsonType: ["date", "null"] },
      ...RECORD_PROPERTIES,
    },
  },
});
