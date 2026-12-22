import { BILL_FREQUENCIES, CURRENCY, MAX_AMOUNT_PAISE, TEXT_LIMITS } from "@money-manager/shared";
import type { ObjectId } from "../../db/client.js";
import { idempotencyKeyIndex, RECORD_PROPERTIES, registerCollection } from "../../db/indexes.js";

export const BILLS_COLLECTION = "bills";
export const BILL_CYCLES_COLLECTION = "billCycles";
export const BILLS_IDEMPOTENCY_INDEX = "userId_idempotencyKey";

const DATE_PATTERN = "^\\d{4}-\\d{2}-\\d{2}$";
const amountProperty = { bsonType: ["int", "long"], minimum: 1, maximum: MAX_AMOUNT_PAISE };

/** How a bill is stored (DESIGN 5.3). */
export type BillDocument = {
  userId: string;
  name: string;
  amount: number;
  currency: typeof CURRENCY;
  categoryId: ObjectId;
  frequency: (typeof BILL_FREQUENCIES)[number];
  dueDay: number;
  nextDueDate: string;
  paused: boolean;
  note: string | null;
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
};

/** One closed cycle of a bill (DESIGN 5.3): its own collection, because it grows every month. */
export type BillCycleDocument = {
  userId: string;
  billId: ObjectId;
  dueDate: string;
  status: "paid" | "skipped";
  amount: number | null;
  transactionId: ObjectId | null;
  createdAt: Date;
};

registerCollection({
  name: BILLS_COLLECTION,
  indexes: [
    { key: { userId: 1, nextDueDate: 1 }, options: { name: "userId_nextDueDate" } },
    idempotencyKeyIndex(BILLS_IDEMPOTENCY_INDEX),
  ],
  validator: {
    bsonType: "object",
    required: [
      "userId",
      "name",
      "amount",
      "currency",
      "categoryId",
      "frequency",
      "dueDay",
      "nextDueDate",
      "paused",
      "note",
      "createdAt",
      "updatedAt",
      "version",
    ],
    properties: {
      userId: { bsonType: "string", minLength: 1 },
      name: { bsonType: "string", minLength: 1, maxLength: TEXT_LIMITS.billName },
      amount: amountProperty,
      currency: { enum: [CURRENCY] },
      categoryId: { bsonType: "objectId" },
      frequency: { enum: [...BILL_FREQUENCIES] },
      dueDay: { bsonType: ["int", "long"], minimum: 1, maximum: 31 },
      nextDueDate: { bsonType: "string", pattern: DATE_PATTERN },
      paused: { bsonType: "bool" },
      note: { bsonType: ["string", "null"], maxLength: TEXT_LIMITS.note },
      ...RECORD_PROPERTIES,
    },
  },
});

// One cycle per due date per bill (DESIGN 5.4), so a double tap can't pay a cycle twice.
registerCollection({
  name: BILL_CYCLES_COLLECTION,
  indexes: [
    { key: { billId: 1, dueDate: 1 }, options: { unique: true, name: "billId_dueDate" } },
    { key: { userId: 1, billId: 1, dueDate: -1 }, options: { name: "userId_billId_dueDate" } },
  ],
  validator: {
    bsonType: "object",
    required: ["userId", "billId", "dueDate", "status", "amount", "transactionId", "createdAt"],
    properties: {
      userId: { bsonType: "string", minLength: 1 },
      billId: { bsonType: "objectId" },
      dueDate: { bsonType: "string", pattern: DATE_PATTERN },
      status: { enum: ["paid", "skipped"] },
      amount: { bsonType: ["int", "long", "null"], minimum: 1, maximum: MAX_AMOUNT_PAISE },
      transactionId: { bsonType: ["objectId", "null"] },
      createdAt: { bsonType: "date" },
    },
  },
});
