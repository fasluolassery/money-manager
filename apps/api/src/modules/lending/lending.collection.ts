import { CURRENCY, LENDING_DIRECTIONS, MAX_AMOUNT_PAISE, TEXT_LIMITS } from "@money-manager/shared";
import type { ObjectId } from "../../db/client.js";
import { idempotencyKeyIndex, RECORD_PROPERTIES, registerCollection } from "../../db/indexes.js";

export const LENDING_COLLECTION = "lendingRecords";
export const LENDING_IDEMPOTENCY_INDEX = "userId_idempotencyKey";

const DATE_PATTERN = "^\\d{4}-\\d{2}-\\d{2}$";
const amountProperty = { bsonType: ["int", "long"], minimum: 1, maximum: MAX_AMOUNT_PAISE };

/** One repayment, embedded in its record (DESIGN 5.3). */
export type RepaymentDocument = {
  _id: ObjectId;
  amount: number;
  date: string;
  transactionId: ObjectId;
  idempotencyKey: string | null;
};

/** How a lending record is stored (DESIGN 5.3). */
export type LendingRecordDocument = {
  userId: string;
  person: string;
  direction: (typeof LENDING_DIRECTIONS)[number];
  amount: number;
  currency: typeof CURRENCY;
  date: string;
  dueDate: string | null;
  note: string | null;
  transactionId: ObjectId;
  repayments: RepaymentDocument[];
  settledAt: Date | null;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
};

const repaymentProperty = {
  bsonType: "object",
  required: ["_id", "amount", "date", "transactionId", "idempotencyKey"],
  properties: {
    _id: { bsonType: "objectId" },
    amount: amountProperty,
    date: { bsonType: "string", pattern: DATE_PATTERN },
    transactionId: { bsonType: "objectId" },
    idempotencyKey: { bsonType: ["string", "null"] },
  },
};

// Indexes from DESIGN 5.4: open and settled lists, person suggestions, retried creates.
registerCollection({
  name: LENDING_COLLECTION,
  indexes: [
    { key: { userId: 1, settledAt: 1 }, options: { name: "userId_settledAt" } },
    { key: { userId: 1, person: 1 }, options: { name: "userId_person" } },
    idempotencyKeyIndex(LENDING_IDEMPOTENCY_INDEX),
  ],
  validator: {
    bsonType: "object",
    required: [
      "userId",
      "person",
      "direction",
      "amount",
      "currency",
      "date",
      "dueDate",
      "note",
      "transactionId",
      "repayments",
      "settledAt",
      "createdAt",
      "updatedAt",
      "version",
    ],
    properties: {
      userId: { bsonType: "string", minLength: 1 },
      person: { bsonType: "string", minLength: 1, maxLength: TEXT_LIMITS.person },
      direction: { enum: [...LENDING_DIRECTIONS] },
      amount: amountProperty,
      currency: { enum: [CURRENCY] },
      date: { bsonType: "string", pattern: DATE_PATTERN },
      dueDate: { bsonType: ["string", "null"], pattern: DATE_PATTERN },
      note: { bsonType: ["string", "null"], maxLength: TEXT_LIMITS.note },
      transactionId: { bsonType: "objectId" },
      repayments: { bsonType: "array", items: repaymentProperty },
      settledAt: { bsonType: ["date", "null"] },
      ...RECORD_PROPERTIES,
    },
  },
});
