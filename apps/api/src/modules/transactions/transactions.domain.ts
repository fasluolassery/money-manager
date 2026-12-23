import {
  type CalendarDate,
  type CategoryId,
  type CreateTransactionBody,
  CURRENCY,
  type Id,
  INITIAL_RECORD_VERSION,
  type Paise,
  RULE_MESSAGES,
  type TransactionResponse,
  type TransactionSourceKind,
  type TransactionType,
  type TrashedTransactionResponse,
  type UpdateTransactionBody,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import { RuleViolationError, ValidationError } from "../../errors.js";

/** A transaction as the service sees it: plain values, no database types (DESIGN 5.3). */
export type Transaction = {
  id: Id;
  userId: string;
  type: TransactionType;
  amount: Paise;
  currency: typeof CURRENCY;
  categoryId: CategoryId;
  date: CalendarDate;
  payee: string | null;
  note: string | null;
  /** A lending transaction names its record (DESIGN 5.3). */
  source: { kind: TransactionSourceKind; recordId?: Id };
  deletedAt: Date | null;
  version: number;
};

/** A transaction to save; a lending source's record id is set where its record is saved. */
export type NewTransaction = Omit<Transaction, "id" | "source"> & {
  source: { kind: TransactionSourceKind };
  idempotencyKey: string | null;
  createdAt: Date;
  updatedAt: Date;
};

/** What `PATCH /transactions/:id` writes; the repository adds the version bump. */
export type TransactionChanges = Partial<
  Pick<Transaction, "type" | "amount" | "categoryId" | "date" | "payee" | "note">
> & { updatedAt: Date };

/** The parts of a category the transaction rules look at. */
export type CategoryForTransaction = { type: "expense" | "income" | "both"; builtIn: boolean };

/** Money-event dates can't be after today in the user's timezone (FR-4.11, FR-9.3). */
export function assertDateNotInFuture(date: CalendarDate, today: CalendarDate): void {
  if (date > today) {
    throw new ValidationError([{ field: "date", message: VALIDATION_MESSAGES.dateInFuture }]);
  }
}

/**
 * A manual transaction needs one of the user's own categories of the same type (FR-4.4, FR-5.2),
 * and never the built-in Lending category (FR-4.3). `null` means it doesn't exist for this user.
 */
export function assertCategoryFits(
  category: CategoryForTransaction | null,
  type: TransactionType,
): void {
  if (category === null) throw new RuleViolationError(RULE_MESSAGES.categoryNotFound);
  if (category.builtIn) throw new RuleViolationError(RULE_MESSAGES.lendingCategoryManual);
  if (category.type !== type) throw new RuleViolationError(RULE_MESSAGES.categoryTypeMismatch);
}

/** Bill and lending transactions are changed from their bill or record (Spec Rule 9). */
export function assertManual(transaction: Pick<Transaction, "source">): void {
  if (transaction.source.kind !== "manual") {
    throw new RuleViolationError(RULE_MESSAGES.transactionNotManual);
  }
}

/** Restore and permanent delete work only on what's in the Trash (FR-9.26). */
export function assertInTrash(
  transaction: Pick<Transaction, "deletedAt">,
): asserts transaction is Pick<Transaction, "deletedAt"> & { deletedAt: Date } {
  if (transaction.deletedAt === null) {
    throw new RuleViolationError(RULE_MESSAGES.transactionNotInTrash);
  }
}

/** A new manual transaction from a validated `POST` body (FR-4.5, FR-9.6). */
export function buildNewTransaction(
  userId: string,
  body: CreateTransactionBody,
  now: Date,
): NewTransaction {
  return {
    userId,
    type: body.type,
    amount: body.amount,
    currency: CURRENCY,
    categoryId: body.categoryId,
    date: body.date,
    payee: body.payee ?? null,
    note: body.note ?? null,
    source: { kind: "manual" },
    deletedAt: null,
    idempotencyKey: body.idempotencyKey ?? null,
    createdAt: now,
    updatedAt: now,
    version: INITIAL_RECORD_VERSION,
  };
}

/** The fields a `PATCH` body changes; fields it leaves out stay as they are. */
export function buildTransactionChanges(
  body: UpdateTransactionBody,
  now: Date,
): TransactionChanges {
  return {
    ...(body.type !== undefined && { type: body.type }),
    ...(body.amount !== undefined && { amount: body.amount }),
    ...(body.categoryId !== undefined && { categoryId: body.categoryId }),
    ...(body.date !== undefined && { date: body.date }),
    ...(body.payee !== undefined && { payee: body.payee }),
    ...(body.note !== undefined && { note: body.note }),
    updatedAt: now,
  };
}

/** Whether a change needs the category rules checked again: a new type or a new category. */
export function changesCategoryOrType(changes: TransactionChanges): boolean {
  return changes.type !== undefined || changes.categoryId !== undefined;
}

/** The API shape of a transaction (DESIGN 6.6): no owner, retry key or trash date. */
export function toTransactionResponse(transaction: Transaction): TransactionResponse {
  return {
    id: transaction.id,
    type: transaction.type,
    amount: transaction.amount,
    currency: transaction.currency,
    categoryId: transaction.categoryId,
    date: transaction.date,
    payee: transaction.payee,
    note: transaction.note,
    source: transaction.source,
    version: transaction.version,
  };
}

/** The API shape of a transaction in the Trash: the usual fields plus when it was deleted. */
export function toTrashedTransactionResponse(
  transaction: Transaction & { deletedAt: Date },
): TrashedTransactionResponse {
  return { ...toTransactionResponse(transaction), deletedAt: transaction.deletedAt.toISOString() };
}
