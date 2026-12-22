import type {
  CalendarDate,
  CreateRepaymentBody,
  Id,
  LendingResponse,
  UpdateRepaymentBody,
} from "@money-manager/shared";
import { type DbSession, withTransaction } from "../../db/transaction.js";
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

/**
 * Adds a repayment and its transaction (FR-8.3, FR-8.8): no more than what remains (FR-8.4), dated
 * today or earlier (FR-9.3). Repaying the rest settles the record (FR-8.6). A retry with the same
 * `idempotencyKey` returns the record as it is, before the version check (DESIGN 6.4).
 */
async function addRepayment(deps: LendingServiceDeps, target: Target, body: CreateRepaymentBody) {
  const { lendingRepository, transactionsRepository, clock } = deps;
  const today = await todayFor(deps, target.userId);
  const saved = await loadRecord(deps, target.userId, target.id);
  if (repaymentWithKey(saved, body.idempotencyKey) !== undefined) {
    return { record: toLendingResponse(saved, today), created: false };
  }
  assertDateNotInFuture(body.date, today);
  const categoryId = await lendingCategory(deps, target.userId);
  const record = await inTransaction(deps, target, async (current, session) => {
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
  return { record, created: true };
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
