import {
  type BillDetailResponse,
  type BillResponse,
  type CategoryId,
  type CreateBillBody,
  type DeletedBillResponse,
  type Id,
  type UpdateBillBody,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import { withTransaction } from "../../db/transaction.js";
import { ValidationError } from "../../errors.js";
import { assertCategoryFits } from "../transactions/transactions.domain.js";
import { createBillActions } from "./bill-actions.js";
import { type BillsServiceDeps, loadBill, todayFor } from "./bills.context.js";
import {
  assertDueAfterLastCycle,
  buildBillChanges,
  buildNewBill,
  toBillCycleResponse,
  toBillResponse,
} from "./bills.domain.js";

export type BillsService = ReturnType<typeof createBillsService>;
export type { BillsServiceDeps } from "./bills.context.js";

/** The default category for a new bill (FR-7.1). */
const DEFAULT_BILL_CATEGORY = "Bills";

/** The bill's category: the one asked for, which must be an expense one, or Bills (FR-7.1). */
async function settleCategory(
  { categoriesRepository }: BillsServiceDeps,
  userId: string,
  asked: CategoryId | undefined,
): Promise<CategoryId> {
  if (asked !== undefined) {
    assertCategoryFits(await categoriesRepository.findById(userId, asked), "expense");
    return asked;
  }
  const categories = await categoriesRepository.listByUser(userId);
  const bills = categories.find((c) => c.name === DEFAULT_BILL_CATEGORY && c.type === "expense");
  if (bills === undefined) {
    throw new ValidationError([
      { field: "categoryId", message: VALIDATION_MESSAGES.billCategoryRequired },
    ]);
  }
  return bills.id;
}

/**
 * Deletes a bill for good (FR-7.17, FR-9.28): its payment transactions become manual ones I can
 * edit, then its cycles and the bill go, all in one transaction (DESIGN 4.6).
 */
async function deleteBill(deps: BillsServiceDeps, userId: string, id: Id, version: number) {
  const { billsRepository, transactionsRepository, mongoClient, clock } = deps;
  const bill = await loadBill(deps, userId, id);
  await withTransaction(mongoClient, async (session) => {
    const cycles = await billsRepository.listCycles(userId, bill.id, session);
    const paid = cycles.flatMap((cycle) => (cycle.transactionId ? [cycle.transactionId] : []));
    await transactionsRepository.makeManual(userId, paid, clock.now(), session);
    await billsRepository.deleteCycles(userId, bill.id, session);
    await billsRepository.deleteBill(bill, version, session);
  });
}

/**
 * Bills (Spec Rule 7, DESIGN 6.5). Every function takes the signed-in `userId` first; it comes
 * from the session, never from the request (DESIGN 4.5). Status uses the user's "today" (FR-7.10).
 */
export function createBillsService(deps: BillsServiceDeps) {
  const { billsRepository, clock } = deps;
  return {
    ...createBillActions(deps),

    async listBills(userId: string): Promise<BillResponse[]> {
      const today = await todayFor(deps, userId);
      return (await billsRepository.listByUser(userId)).map((bill) => toBillResponse(bill, today));
    },

    async getBill(userId: string, id: Id): Promise<BillDetailResponse> {
      const today = await todayFor(deps, userId);
      const bill = await loadBill(deps, userId, id);
      const cycles = await billsRepository.listCycles(userId, bill.id);
      return { ...toBillResponse(bill, today), cycles: cycles.map(toBillCycleResponse) };
    },

    /** Adds a bill (FR-7.1); a retried `idempotencyKey` returns the first one (DESIGN 6.4). */
    async createBill(userId: string, body: CreateBillBody) {
      const today = await todayFor(deps, userId);
      if (body.idempotencyKey !== undefined) {
        const saved = await billsRepository.findByIdempotencyKey(userId, body.idempotencyKey);
        if (saved !== null) return { bill: toBillResponse(saved, today), created: false };
      }
      const categoryId = await settleCategory(deps, userId, body.categoryId);
      const result = await billsRepository.insertBill(
        buildNewBill(userId, { ...body, categoryId }, clock.now()),
      );
      return { bill: toBillResponse(result.bill, today), created: result.created };
    },

    /** Edits a bill; a new next due date also sets the remembered day (FR-7.6, DESIGN 4.7). */
    async updateBill(userId: string, id: Id, body: UpdateBillBody): Promise<BillResponse> {
      const today = await todayFor(deps, userId);
      const bill = await loadBill(deps, userId, id);
      if (body.categoryId !== undefined) await settleCategory(deps, userId, body.categoryId);
      assertDueAfterLastCycle(body.nextDueDate, await billsRepository.latestCycle(userId, id));
      const updated = await billsRepository.updateBill(
        bill,
        body.version,
        buildBillChanges(body, clock.now()),
      );
      return toBillResponse(updated, today);
    },

    async deleteBill(userId: string, id: Id, version: number): Promise<DeletedBillResponse> {
      await deleteBill(deps, userId, id, version);
      return { id };
    },
  };
}
