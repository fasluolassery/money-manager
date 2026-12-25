import { z } from "zod";
import { CURRENCY } from "../money.js";
import { BILL_FREQUENCIES } from "./bills.js";
import { CATEGORY_TYPES } from "./categories.js";
import {
  amountSchema,
  calendarDateSchema,
  categoryIdSchema,
  iconColourSchema,
  iconNameSchema,
  idSchema,
  openingBalanceSchema,
  timezoneSchema,
  versionSchema,
} from "./common.js";
import { lendingDirectionSchema } from "./lending.js";
import { transactionSourceKindSchema, transactionTypeSchema } from "./transactions.js";

/**
 * The backup file's format; bump it when the shape changes, so a restore can read old files (FR-10.4).
 * Version 2: categories have an icon and a colour instead of an emoji. Version 3: goals too.
 */
export const BACKUP_FORMAT_VERSION = 3;

const timestampSchema = z.iso.datetime();

/** When a document was made and last changed, and its version, as stored (DESIGN 4.7). */
const recordMeta = {
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
  version: versionSchema,
};

const backupProfileSchema = z.object({
  timezone: timezoneSchema,
  openingBalance: openingBalanceSchema,
  openingBalanceDate: calendarDateSchema,
  currency: z.literal(CURRENCY),
  lastBackupAt: timestampSchema.nullable(),
  onboardedAt: timestampSchema.nullable(),
  ...recordMeta,
});

const backupCategorySchema = z.object({
  id: idSchema,
  name: z.string(),
  icon: iconNameSchema,
  colour: iconColourSchema,
  type: z.enum(CATEGORY_TYPES),
  builtIn: z.boolean(),
  ...recordMeta,
});

/** A transaction, Trash included (`deletedAt` set), with the links a restore needs (DESIGN 5.3). */
const backupTransactionSchema = z.object({
  id: idSchema,
  type: transactionTypeSchema,
  categoryId: categoryIdSchema,
  date: calendarDateSchema,
  amount: amountSchema,
  currency: z.literal(CURRENCY),
  payee: z.string().nullable(),
  note: z.string().nullable(),
  source: z.object({
    kind: transactionSourceKindSchema,
    billCycleId: idSchema.optional(),
    recordId: idSchema.optional(),
    repaymentId: idSchema.optional(),
  }),
  deletedAt: timestampSchema.nullable(),
  ...recordMeta,
});

const backupGoalSchema = z.object({
  id: idSchema,
  name: z.string(),
  targetAmount: amountSchema,
  currency: z.literal(CURRENCY),
  deadline: calendarDateSchema.nullable(),
  icon: iconNameSchema,
  colour: iconColourSchema,
  contributions: z.array(
    z.object({ id: idSchema, amount: amountSchema, date: calendarDateSchema }),
  ),
  completedAt: timestampSchema.nullable(),
  ...recordMeta,
});

const backupBillSchema = z.object({
  id: idSchema,
  name: z.string(),
  amount: amountSchema,
  currency: z.literal(CURRENCY),
  categoryId: categoryIdSchema,
  frequency: z.enum(BILL_FREQUENCIES),
  dueDay: z.number().int().min(1).max(31),
  nextDueDate: calendarDateSchema,
  paused: z.boolean(),
  note: z.string().nullable(),
  ...recordMeta,
});

const backupBillCycleSchema = z.object({
  id: idSchema,
  billId: idSchema,
  dueDate: calendarDateSchema,
  status: z.enum(["paid", "skipped"]),
  amount: amountSchema.nullable(),
  transactionId: idSchema.nullable(),
  createdAt: timestampSchema,
});

const backupLendingRecordSchema = z.object({
  id: idSchema,
  person: z.string(),
  direction: lendingDirectionSchema,
  date: calendarDateSchema,
  dueDate: calendarDateSchema.nullable(),
  amount: amountSchema,
  currency: z.literal(CURRENCY),
  note: z.string().nullable(),
  transactionId: idSchema,
  repayments: z.array(
    z.object({
      id: idSchema,
      amount: amountSchema,
      date: calendarDateSchema,
      transactionId: idSchema,
    }),
  ),
  settledAt: timestampSchema.nullable(),
  ...recordMeta,
});

/**
 * `GET /me/backup`: the export schema (DESIGN 6.6, FR-10.3, FR-10.4). Everything the user has,
 * with ids so a later restore can rebuild links, and nothing internal: no `userId`, retry keys,
 * lowercase names or sign-in data.
 */
export const backupFileSchema = z.object({
  formatVersion: z.literal(BACKUP_FORMAT_VERSION),
  exportedAt: timestampSchema,
  profile: backupProfileSchema,
  categories: z.array(backupCategorySchema),
  transactions: z.array(backupTransactionSchema),
  goals: z.array(backupGoalSchema),
  bills: z.array(backupBillSchema),
  billCycles: z.array(backupBillCycleSchema),
  lendingRecords: z.array(backupLendingRecordSchema),
});

export type BackupFile = z.infer<typeof backupFileSchema>;

/** The download's file name, from the user's own calendar date (FR-10.3). */
export function backupFileName(date: string): string {
  return `outgo-backup-${date}.json`;
}
