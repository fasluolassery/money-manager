import {
  type CategoryId,
  type CategoryResponse,
  type CreateCategoryBody,
  type DeleteCategoryBody,
  type DeletedCategoryResponse,
  RULE_MESSAGES,
  toId,
  type UpdateCategoryBody,
} from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import type { MongoClient } from "../../db/client.js";
import { withTransaction } from "../../db/transaction.js";
import { NotFoundError, RuleViolationError } from "../../errors.js";
import type { BillsRepository } from "../bills/bills.repository.js";
import type { TransactionsRepository } from "../transactions/transactions.repository.js";
import {
  assertDeletable,
  assertEditable,
  assertMoveTarget,
  assertTypeChangeAllowed,
  buildCategoryChanges,
  buildNewCategory,
  type Category,
  changesType,
  toCategoryResponse,
} from "./categories.domain.js";
import type { CategoriesRepository } from "./categories.repository.js";

export type CategoriesService = ReturnType<typeof createCategoriesService>;

export type CategoriesServiceDeps = {
  categoriesRepository: CategoriesRepository;
  transactionsRepository: TransactionsRepository;
  billsRepository: BillsRepository;
  mongoClient: MongoClient;
  clock: Clock;
};

/** Whether any transaction or bill uses the category (FR-5.8). */
async function isInUse(deps: CategoriesServiceDeps, userId: string, id: CategoryId) {
  const [transactions, bills] = await Promise.all([
    deps.transactionsRepository.hasTransactionsInCategory(userId, id),
    deps.billsRepository.hasBillsInCategory(userId, id),
  ]);
  return transactions || bills;
}

/**
 * Deletes a category. One in use needs a category of the same type to take its transactions and
 * bills; moving them and deleting it commit together or not at all (FR-5.8, DESIGN 4.6).
 */
async function deleteCategory(
  deps: CategoriesServiceDeps,
  category: Category & { userId: string },
  body: DeleteCategoryBody,
): Promise<void> {
  const { categoriesRepository, transactionsRepository, billsRepository, mongoClient, clock } =
    deps;
  const { userId } = category;
  assertDeletable(category);
  if (!(await isInUse(deps, userId, category.id))) {
    await categoriesRepository.deleteCategory(category, body.version);
    return;
  }
  if (body.moveToCategoryId === undefined) {
    throw new RuleViolationError(RULE_MESSAGES.moveTargetRequired);
  }
  const to = body.moveToCategoryId;
  assertMoveTarget(category, await categoriesRepository.findById(userId, to));
  await withTransaction(mongoClient, async (session) => {
    const move = { from: category.id, to, now: clock.now() };
    await transactionsRepository.moveToCategory(userId, move, session);
    await billsRepository.moveToCategory(userId, move, session);
    await categoriesRepository.deleteCategory(category, body.version, session);
  });
}

/**
 * Categories (Spec Rule 5, DESIGN 6.5). Every function takes the signed-in `userId` first;
 * it comes from the session, never from the request (DESIGN 4.5).
 */
export function createCategoriesService(deps: CategoriesServiceDeps) {
  const { categoriesRepository, transactionsRepository, clock } = deps;

  async function loadCategory(userId: string, id: CategoryId) {
    const category = await categoriesRepository.findById(userId, id);
    if (category === null) throw new NotFoundError();
    return { ...category, userId };
  }

  return {
    async listCategories(userId: string): Promise<CategoryResponse[]> {
      return (await categoriesRepository.listByUser(userId)).map(toCategoryResponse);
    },

    /** Adds a category (FR-5.5); a retried `idempotencyKey` returns the first one (DESIGN 6.4). */
    async createCategory(userId: string, body: CreateCategoryBody) {
      if (body.idempotencyKey !== undefined) {
        const saved = await categoriesRepository.findByIdempotencyKey(userId, body.idempotencyKey);
        if (saved !== null) return { category: toCategoryResponse(saved), created: false };
      }
      const result = await categoriesRepository.insertCategory(
        buildNewCategory(userId, body, clock.now()),
      );
      return { category: toCategoryResponse(result.category), created: result.created };
    },

    /** Rename, new icon or colour, or a new type while unused (FR-5.3, FR-5.5, FR-5.7, FR-8.9). */
    async updateCategory(
      userId: string,
      id: CategoryId,
      body: UpdateCategoryBody,
    ): Promise<CategoryResponse> {
      const category = await loadCategory(userId, id);
      assertEditable(category, body);
      if (changesType(category, body)) {
        assertTypeChangeAllowed(await transactionsRepository.hasTransactionsInCategory(userId, id));
      }
      const changes = buildCategoryChanges(body, clock.now());
      return toCategoryResponse(
        await categoriesRepository.updateCategory(category, body.version, changes),
      );
    },

    async deleteCategory(
      userId: string,
      id: CategoryId,
      body: DeleteCategoryBody,
    ): Promise<DeletedCategoryResponse> {
      const category = await loadCategory(userId, id);
      await deleteCategory(deps, category, body);
      return { id: toId(id) };
    },
  };
}
