import {
  type BillDetailResponse,
  type BillResponse,
  type CategoryId,
  type CreateBillBody,
  type DeletedBillResponse,
  type Id,
  todayIn,
  type UpdateBillBody,
  VALIDATION_MESSAGES,
} from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import type { MongoClient } from "../../db/client.js";
import { withTransaction } from "../../db/transaction.js";
import { NotFoundError, ValidationError } from "../../errors.js";
import type { CategoriesRepository } from "../categories/categories.repository.js";
import { assertCategoryFits } from "../transactions/transactions.domain.js";
import type { TransactionsRepository } from "../transactions/transactions.repository.js";
import type { UsersRepository } from "../users/users.repository.js";
import {
  buildBillChanges,
  buildNewBill,
  toBillCycleResponse,
  toBillResponse,
} from "./bills.domain.js";
import type { BillsRepository } from "./bills.repository.js";

export type BillsService = ReturnType<typeof createBillsService>;

export type BillsServiceDeps = {
  billsRepository: BillsRepository;
  categoriesRepository: CategoriesRepository;
  transactionsRepository: TransactionsRepository;
  usersRepository: UsersRepository;
  mongoClient: MongoClient;
  clock: Clock;
};

/** The default category for a new bill (FR-7.1). */
const DEFAULT_BILL_CATEGORY = "Bills";

async function todayFor({ usersRepository, clock }: BillsServiceDeps, userId: string) {
  const profile = await usersRepository.findByUserId(userId);
  if (profile === null) throw new NotFoundError();
  return todayIn(profile.timezone, clock.now());
}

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

async function loadBill({ billsRepository }: BillsServiceDeps, userId: string, id: Id) {
  const bill = await billsRepository.findById(userId, id);
  if (bill === null) throw new NotFoundError();
  return bill;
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
