import type {
  CalendarDate,
  CreateRepaymentBody,
  Id,
  LendingResponse,
  UpdateRepaymentBody,
} from "@money-manager/shared";
import { type DbSession, withTransaction } from "../../db/transaction.js";
import { StaleRecordError } from "../../errors.js";
import { assertDateNotInFuture } from "../transactions/transactions.domain.js";
import {
  type LendingServiceDeps,
  lendingCategory,
  loadRecord,
  todayFor,
} from "./lending.context.js";
import { checkRepayment, type LendingRecord, toLendingResponse } from "./lending.domain.js";
import {
  buildRepaymentTransaction,
  findRepayment,
  repaymentChanges,
  repaymentTransactionChanges,
  repaymentWithKey,
} from "./repayments.domain.js";

type Target = { userId: string; id: Id; version: number };
type Work = (
  record: LendingRecord,
  session: DbSession,
  today: CalendarDate,
) => Promise<LendingRecord>;

/**
 * Runs one repayment change as a single DB transaction, reading the record inside it, so the
 * record, its repayments and their transactions always agree (FR-11.1, DESIGN 4.6).
 */
async function inTransaction(
  deps: LendingServiceDeps,
  target: Target,
  work: Work,
): Promise<LendingResponse> {
  const today = await todayFor(deps, target.userId);
  const updated = await withTransaction(deps.mongoClient, async (session) =>
    work(await loadRecord(deps, target.userId, target.id, session), session, today),
  );
  return toLendingResponse(updated, today);
}

/** The record, when a repayment with this retry key is already on it (DESIGN 6.4). */
async function alreadyRepaid(deps: LendingServiceDeps, target: Target, key: string | undefined) {
  const record = await loadRecord(deps, target.userId, target.id);
  if (repaymentWithKey(record, key) === undefined) return null;
  const today = await todayFor(deps, target.userId);
  return { record: toLendingResponse(record, today), created: false };
}

/**
 * Adds a repayment once (FR-8.3). A retry returns the record as it is, before the version check;
 * so does one sent at the same time, which loses to the first on the version (DESIGN 6.4).
 */
async function addRepayment(deps: LendingServiceDeps, target: Target, body: CreateRepaymentBody) {
  const saved = await alreadyRepaid(deps, target, body.idempotencyKey);
  if (saved !== null) return saved;
  try {
    return { record: await saveRepayment(deps, target, body), created: true };
  } catch (error) {
    const first =
      error instanceof StaleRecordError
        ? await alreadyRepaid(deps, target, body.idempotencyKey)
        : null;
    if (first === null) throw error;
    return first;
  }
}

/**
 * Saves a repayment and its transaction (FR-8.3, FR-8.8): no more than what remains (FR-8.4), dated
 * today or earlier (FR-9.3). Repaying the rest settles the record (FR-8.6).
 */
async function saveRepayment(deps: LendingServiceDeps, target: Target, body: CreateRepaymentBody) {
  const { lendingRepository, transactionsRepository, clock } = deps;
  const today = await todayFor(deps, target.userId);
  assertDateNotInFuture(body.date, today);
  const categoryId = await lendingCategory(deps, target.userId);
  return inTransaction(deps, target, async (current, session) => {
    checkRepayment(current, body.amount);
    const now = clock.now();
    const ids = { id: lendingRepository.newId(), transactionId: lendingRepository.newId() };
    const repayment = {
      ...ids,
      amount: body.amount,
      date: body.date,
      idempotencyKey: body.idempotencyKey ?? null,
    };
    const changes = repaymentChanges(current, [...current.repayments, repayment], now);
    const updated = await lendingRepository.updateRecord(current, target.version, changes, session);
    const transaction = buildRepaymentTransaction(current, repayment, { categoryId, now });
    await transactionsRepository.insertLendingTransaction(
      { id: ids.transactionId, transaction, recordId: current.id, repaymentId: ids.id },
      session,
    );
    return updated;
  });
}

/** Edits a repayment and its transaction; its own old amount doesn't count against it (FR-8.4, FR-8.10). */
async function editRepayment(
  deps: LendingServiceDeps,
  target: Target & { repaymentId: Id },
  body: UpdateRepaymentBody,
) {
  const { lendingRepository, transactionsRepository, clock } = deps;
  return inTransaction(deps, target, async (current, session, today) => {
    const old = findRepayment(current, target.repaymentId);
    const edited = { ...old, amount: body.amount ?? old.amount, date: body.date ?? old.date };
    if (body.date !== undefined) assertDateNotInFuture(body.date, today);
    checkRepayment(current, edited.amount, old.id);
    const now = clock.now();
    const others = current.repayments.filter((r) => r.id !== old.id);
    const changes = repaymentChanges(current, [...others, edited], now);
    const updated = await lendingRepository.updateRecord(current, target.version, changes, session);
    await transactionsRepository.updateLendingTransaction(
      { userId: target.userId, id: old.transactionId },
      repaymentTransactionChanges(edited, now),
      session,
    );
    return updated;
  });
}

/** Deletes a repayment and its transaction; a settled record opens again (FR-8.6, FR-8.13). */
async function deleteRepayment(deps: LendingServiceDeps, target: Target & { repaymentId: Id }) {
  const { lendingRepository, transactionsRepository, clock } = deps;
  return inTransaction(deps, target, async (current, session) => {
    const old = findRepayment(current, target.repaymentId);
    const others = current.repayments.filter((r) => r.id !== old.id);
    const changes = repaymentChanges(current, others, clock.now());
    const updated = await lendingRepository.updateRecord(current, target.version, changes, session);
    await transactionsRepository.removeLendingTransactions(
      target.userId,
      [old.transactionId],
      session,
    );
    return updated;
  });
}

/**
 * Repayments (Spec Rule 8, DESIGN 6.5). Each change sends the record's `version`, because it
 * changes the record (DESIGN 4.7), and answers with the record as it is afterwards.
 */
export function createRepaymentActions(deps: LendingServiceDeps) {
  return {
    addRepayment: (userId: string, id: Id, body: CreateRepaymentBody) =>
      addRepayment(deps, { userId, id, version: body.version }, body),
    editRepayment: (userId: string, ids: { id: Id; repaymentId: Id }, body: UpdateRepaymentBody) =>
      editRepayment(deps, { userId, ...ids, version: body.version }, body),
    deleteRepayment: (userId: string, ids: { id: Id; repaymentId: Id }, version: number) =>
      deleteRepayment(deps, { userId, ...ids, version }),
  };
}
