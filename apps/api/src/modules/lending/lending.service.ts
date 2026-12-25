import type {
  CreateLendingBody,
  DeletedLendingResponse,
  Id,
  LendingListQuery,
  LendingResponse,
  UpdateLendingBody,
} from "@money-manager/shared";
import { type DbSession, withTransaction } from "../../db/transaction.js";
import { ConflictError } from "../../errors.js";
import { assertDateNotInFuture } from "../transactions/transactions.domain.js";
import {
  type LendingServiceDeps,
  lendingCategory,
  loadRecord,
  todayFor,
} from "./lending.context.js";
import {
  applyEdit,
  assertDirectionChangeable,
  assertDueNotBeforeDate,
  buildNewRecord,
  buildRecordChanges,
  buildRecordTransaction,
  checkAmountChange,
  recordTransactionChanges,
  toLendingResponse,
  transactionIdsOf,
} from "./lending.domain.js";
import { createRepaymentActions } from "./lending-repayments.js";

export type LendingService = ReturnType<typeof createLendingService>;

export type { LendingServiceDeps } from "./lending.context.js";

/**
 * Saves a record and its Lending transaction together (FR-8.8, FR-11.1). A retried
 * `idempotencyKey` returns the record saved first and creates nothing (DESIGN 6.4).
 */
async function createRecord(deps: LendingServiceDeps, userId: string, body: CreateLendingBody) {
  const { lendingRepository, transactionsRepository, mongoClient, clock } = deps;
  const today = await todayFor(deps, userId);
  const retried = async () =>
    body.idempotencyKey === undefined
      ? null
      : lendingRepository.findByIdempotencyKey(userId, body.idempotencyKey);
  const saved = await retried();
  if (saved !== null) return { record: toLendingResponse(saved, today), created: false };
  assertDateNotInFuture(body.date, today);
  const categoryId = await lendingCategory(deps, userId);
  const now = clock.now();
  const made = { id: lendingRepository.newId(), transactionId: lendingRepository.newId(), now };
  const record = buildNewRecord(userId, body, made);
  const save = async (session: DbSession) => {
    await lendingRepository.insertRecord(record, session);
    const transaction = buildRecordTransaction(record, { categoryId, now });
    const linked = { id: made.transactionId, transaction, recordId: made.id };
    await transactionsRepository.insertLendingTransaction(linked, session);
  };
  try {
    await withTransaction(mongoClient, save);
    return { record: toLendingResponse(record, today), created: true };
  } catch (error) {
    // A retry sent at the same time was saved first, so that one is the answer (DESIGN 6.4).
    const first = error instanceof ConflictError ? await retried() : null;
    if (first === null) throw error;
    return { record: toLendingResponse(first, today), created: false };
  }
}

/**
 * Edits a record and brings its transaction in line (FR-8.10): the amount can't go below what's
 * been repaid (FR-8.11), direction is fixed once there are repayments (FR-8.12), and the dates
 * keep their rules (FR-9.3, FR-9.4). Settled follows the new amount (FR-8.6).
 */
async function updateRecord(
  deps: LendingServiceDeps,
  userId: string,
  id: Id,
  body: UpdateLendingBody,
): Promise<LendingResponse> {
  const { lendingRepository, transactionsRepository, mongoClient, clock } = deps;
  const today = await todayFor(deps, userId);
  const updated = await withTransaction(mongoClient, async (session) => {
    const record = await loadRecord(deps, userId, id, session);
    const edited = applyEdit(record, body);
    if (body.date !== undefined) assertDateNotInFuture(body.date, today);
    assertDueNotBeforeDate(edited);
    if (body.amount !== undefined) checkAmountChange(record, body.amount);
    assertDirectionChangeable(record, body.direction);
    const now = clock.now();
    const saved = await lendingRepository.updateRecord(
      record,
      body.version,
      buildRecordChanges(record, body, now),
      session,
    );
    const owned = { userId, id: record.transactionId };
    await transactionsRepository.updateLendingTransaction(
      owned,
      recordTransactionChanges(edited, now),
      session,
    );
    return saved;
  });
  return toLendingResponse(updated, today);
}

/** Deletes a record for good with its repayments and every transaction they made (FR-8.14). */
async function deleteRecord(deps: LendingServiceDeps, userId: string, id: Id, version: number) {
  const { lendingRepository, transactionsRepository, mongoClient } = deps;
  await withTransaction(mongoClient, async (session) => {
    const record = await loadRecord(deps, userId, id, session);
    await transactionsRepository.removeLendingTransactions(
      userId,
      transactionIdsOf(record),
      session,
    );
    await lendingRepository.deleteRecord(record, version, session);
  });
}

/**
 * Lending records (Spec Rule 8, DESIGN 6.5). Every function takes the signed-in `userId` first; it
 * comes from the session, never from the request (DESIGN 4.5). Status uses the user's "today".
 */
export function createLendingService(deps: LendingServiceDeps) {
  const { lendingRepository } = deps;
  return {
    ...createRepaymentActions(deps),
    async listRecords(userId: string, query: LendingListQuery): Promise<LendingResponse[]> {
      const today = await todayFor(deps, userId);
      const settled = query.status === undefined ? undefined : query.status === "settled";
      const records = await lendingRepository.list(userId, {
        ...(query.direction !== undefined && { direction: query.direction }),
        ...(settled !== undefined && { settled }),
      });
      return records.map((record) => toLendingResponse(record, today));
    },
    async getRecord(userId: string, id: Id): Promise<LendingResponse> {
      const today = await todayFor(deps, userId);
      return toLendingResponse(await loadRecord(deps, userId, id), today);
    },
    createRecord: (userId: string, body: CreateLendingBody) => createRecord(deps, userId, body),
    updateRecord: (userId: string, id: Id, body: UpdateLendingBody) =>
      updateRecord(deps, userId, id, body),
    async deleteRecord(userId: string, id: Id, version: number): Promise<DeletedLendingResponse> {
      await deleteRecord(deps, userId, id, version);
      return { id };
    },
    suggestPeople: async (userId: string, q: string) => ({
      people: await lendingRepository.findPeople(userId, q),
    }),
  };
}
