import {
  CURRENCY,
  MAX_AMOUNT_PAISE,
  TEXT_LIMITS,
  TRANSACTION_SOURCE_KINDS,
  TRANSACTION_TYPES,
  type TransactionSourceKind,
  type TransactionType,
} from "@money-manager/shared";
import type { ObjectId } from "../../db/client.js";
import { idempotencyKeyIndex, RECORD_PROPERTIES, registerCollection } from "../../db/indexes.js";

export const TRANSACTIONS_COLLECTION = "transactions";

/** The unique index that makes a retried create return the first one (DESIGN 5.4, 6.4). */
export const TRANSACTIONS_IDEMPOTENCY_INDEX = "userId_idempotencyKey";

/** Trashed transactions are removed by MongoDB 30 days after `deletedAt` (FR-9.27). */
const TRASH_TTL_SECONDS = 30 * 24 * 60 * 60;

/** How a transaction is stored (DESIGN 5.3). `amount` is positive paise; `type` gives the sign. */
export type TransactionDocument = {
  userId: string;
  type: TransactionType;
  amount: number;
  currency: typeof CURRENCY;
  categoryId: ObjectId;
  date: string;
  payee: string | null;
  note: string | null;
  /** Where it came from; a bill payment also names its cycle (DESIGN 5.3). */
  source: {
    kind: TransactionSourceKind;
    billCycleId?: ObjectId;
    recordId?: ObjectId;
    repaymentId?: ObjectId;
  };
  deletedAt: Date | null;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
};

const transactionsValidator = {
  bsonType: "object",
  required: [
    "userId",
    "type",
    "amount",
    "currency",
    "categoryId",
    "date",
    "payee",
    "note",
    "source",
    "deletedAt",
    "idempotencyKey",
    "createdAt",
    "updatedAt",
    "version",
  ],
  properties: {
    userId: { bsonType: "string", minLength: 1 },
    type: { enum: [...TRANSACTION_TYPES] },
    amount: { bsonType: ["int", "long"], minimum: 1, maximum: MAX_AMOUNT_PAISE },
    currency: { enum: [CURRENCY] },
    categoryId: { bsonType: "objectId" },
    date: { bsonType: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$" },
    payee: { bsonType: ["string", "null"], maxLength: TEXT_LIMITS.payee },
    note: { bsonType: ["string", "null"], maxLength: TEXT_LIMITS.note },
    source: {
      bsonType: "object",
      required: ["kind"],
      properties: {
        kind: { enum: [...TRANSACTION_SOURCE_KINDS] },
        billCycleId: { bsonType: "objectId" },
        recordId: { bsonType: "objectId" },
        repaymentId: { bsonType: "objectId" },
      },
    },
    deletedAt: { bsonType: ["date", "null"] },
    ...RECORD_PROPERTIES,
  },
};

// Indexes from DESIGN 5.4: the list, category filters, payees, the Trash and its TTL, retries.
registerCollection({
  name: TRANSACTIONS_COLLECTION,
  indexes: [
    { key: { userId: 1, date: -1 }, options: { name: "userId_date" } },
    { key: { userId: 1, categoryId: 1, date: -1 }, options: { name: "userId_categoryId_date" } },
    { key: { userId: 1, payee: 1 }, options: { name: "userId_payee" } },
    {
      key: { deletedAt: 1 },
      options: { name: "deletedAt_ttl", expireAfterSeconds: TRASH_TTL_SECONDS },
    },
    { key: { userId: 1, deletedAt: -1 }, options: { name: "userId_deletedAt" } },
    idempotencyKeyIndex(TRANSACTIONS_IDEMPOTENCY_INDEX),
  ],
  validator: transactionsValidator,
});
