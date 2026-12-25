import {
  type BillResponse,
  type CalendarDate,
  type Id,
  type Paise,
  type PayBillBody,
  type ResumeBillBody,
  RULE_MESSAGES,
} from "@money-manager/shared";
import { type DbSession, withTransaction } from "../../db/transaction.js";
import { RuleViolationError } from "../../errors.js";
import { type BillsServiceDeps, loadBill, todayFor } from "./bills.context.js";
import {
  assertDueAfterLastCycle,
  assertNotPaused,
  assertPaused,
  type Bill,
  buildBillPayment,
  buildCycle,
  closeCycle,
  reopenCycle,
  scheduleFrom,
  toBillResponse,
} from "./bills.domain.js";

type Action = { userId: string; id: Id; version: number };
type Work = (bill: Bill, session: DbSession, today: CalendarDate) => Promise<Bill>;

/**
 * Runs one action as a single database transaction, reading the bill inside it, and returns the
 * bill as it is afterwards with its status today (FR-11.1, DESIGN 4.6).
 */
async function inTransaction(
  deps: BillsServiceDeps,
  action: Action,
  work: Work,
): Promise<BillResponse> {
  const today = await todayFor(deps, action.userId);
  const updated = await withTransaction(deps.mongoClient, async (session) =>
    work(await loadBill(deps, action.userId, action.id, session), session, today),
  );
  return toBillResponse(updated, today);
}

/**
 * Closes the current cycle, paid with `amount` or skipped when it's null (FR-7.11–FR-7.15): the
 * due date moves on, a payment saves its expense, and the cycle is recorded. A stale version, or
 * a cycle that is already closed, rolls it all back with `409`.
 */
function closeCurrentCycle(deps: BillsServiceDeps, action: Action, amount: Paise | null): Work {
  const { billsRepository, transactionsRepository, clock } = deps;
  return async (bill, session, today) => {
    assertNotPaused(bill);
    const now = clock.now();
    const changes = closeCycle(bill, now);
    const moved = await billsRepository.updateBill(bill, action.version, changes, session);
    const id = billsRepository.newCycleId();
    const payment =
      amount === null
        ? null
        : {
            amount,
            transactionId: await transactionsRepository.insertBillPayment(
              { transaction: buildBillPayment(bill, { amount, today, now }), billCycleId: id },
              session,
            ),
          };
    await billsRepository.insertCycle(buildCycle(bill, { id, payment, now }), session);
    return moved;
  };
}

/**
 * Undoes the most recent cycle only (FR-7.19): the due date goes back to it, the cycle goes, and
 * a payment's transaction is removed for good.
 */
async function undoBill(deps: BillsServiceDeps, action: Action) {
  const { billsRepository, transactionsRepository, clock } = deps;
  return inTransaction(deps, action, async (bill, session) => {
    const cycle = await billsRepository.latestCycle(bill.userId, bill.id, session);
    if (cycle === null) throw new RuleViolationError(RULE_MESSAGES.billNothingToUndo);
    const moved = await billsRepository.updateBill(
      bill,
      action.version,
      reopenCycle(cycle, clock.now()),
      session,
    );
    await billsRepository.deleteCycle({ id: cycle.id, userId: bill.userId }, session);
    if (cycle.transactionId !== null) {
      const owned = { id: cycle.transactionId, userId: bill.userId };
      await transactionsRepository.removeBillPayment(owned, session);
    }
    return moved;
  });
}

/** Pause (FR-7.16): no reminders and never overdue. */
async function pauseBill(deps: BillsServiceDeps, action: Action) {
  return inTransaction(deps, action, async (bill, session) => {
    assertNotPaused(bill);
    const changes = { paused: true, updatedAt: deps.clock.now() };
    return deps.billsRepository.updateBill(bill, action.version, changes, session);
  });
}

/** Resume on a due date I choose, which also becomes the remembered day (FR-7.6, FR-7.16). */
async function resumeBill(deps: BillsServiceDeps, action: Action, body: ResumeBillBody) {
  return inTransaction(deps, action, async (bill, session) => {
    assertPaused(bill);
    const last = await deps.billsRepository.latestCycle(bill.userId, bill.id, session);
    assertDueAfterLastCycle(body.nextDueDate, last);
    const changes = {
      paused: false,
      ...scheduleFrom(body.nextDueDate),
      updatedAt: deps.clock.now(),
    };
    return deps.billsRepository.updateBill(bill, action.version, changes, session);
  });
}

/**
 * The bill actions (Spec Rule 7, DESIGN 6.5). Each one sends the bill's `version` (DESIGN 4.7)
 * and writes every record it touches in one database transaction (FR-11.1).
 */
export function createBillActions(deps: BillsServiceDeps) {
  return {
    /** Pays the current cycle with the amount I confirm (FR-7.11–FR-7.14). */
    payBill: (userId: string, id: Id, body: PayBillBody) => {
      const action = { userId, id, version: body.version };
      return inTransaction(deps, action, closeCurrentCycle(deps, action, body.amount));
    },
    /** Skips the current cycle without a transaction (FR-7.15). */
    skipBill: (userId: string, id: Id, version: number) => {
      const action = { userId, id, version };
      return inTransaction(deps, action, closeCurrentCycle(deps, action, null));
    },
    undoBill: (userId: string, id: Id, version: number) => undoBill(deps, { userId, id, version }),
    pauseBill: (userId: string, id: Id, version: number) =>
      pauseBill(deps, { userId, id, version }),
    resumeBill: (userId: string, id: Id, body: ResumeBillBody) =>
      resumeBill(deps, { userId, id, version: body.version }, body),
  };
}
