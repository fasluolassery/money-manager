import {
  type CreateTransactionBody,
  type DeletedTransactionResponse,
  type Id,
  type ListTransactionFiltersQuery,
  type ListTransactionsQuery,
  type PayeeSuggestionsResponse,
  type TransactionListResponse,
  type TransactionResponse,
  type TrashedTransactionResponse,
  type TrashListResponse,
  todayIn,
  type UpdateTransactionBody,
} from "@money-manager/shared";
import type { Clock } from "../../clock.js";
import { NotFoundError } from "../../errors.js";
import type { CategoriesRepository } from "../categories/categories.repository.js";
import type { UsersRepository } from "../users/users.repository.js";
import {
  assertCategoryFits,
  assertDateNotInFuture,
  assertInTrash,
  assertManual,
  buildNewTransaction,
  buildTransactionChanges,
  changesCategoryOrType,
  type Transaction,
  type TransactionChanges,
  toTransactionResponse,
  toTrashedTransactionResponse,
} from "./transactions.domain.js";
import type { TransactionsRepository } from "./transactions.repository.js";

export type TransactionsService = ReturnType<typeof createTransactionsService>;

export type TransactionsServiceDeps = {
  transactionsRepository: TransactionsRepository;
  categoriesRepository: CategoriesRepository;
  usersRepository: UsersRepository;
  clock: Clock;
};

/** "Today" in the user's own timezone (FR-9.8). */
async function todayFor(usersRepository: UsersRepository, userId: string, now: Date) {
  const profile = await usersRepository.findByUserId(userId);
  if (profile === null) throw new NotFoundError();
  return todayIn(profile.timezone, now);
}

/** An edit keeps the date not in the future and the category fitting the type (FR-4.4). */
async function checkChanges(
  repositories: Pick<TransactionsServiceDeps, "categoriesRepository" | "usersRepository">,
  transaction: Transaction,
  edit: { changes: TransactionChanges; now: Date },
): Promise<void> {
  const { changes, now } = edit;
  const { userId } = transaction;
  if (changes.date !== undefined) {
    const today = await todayFor(repositories.usersRepository, userId, now);
    assertDateNotInFuture(changes.date, today);
  }
  if (changesCategoryOrType(changes)) {
    const categoryId = changes.categoryId ?? transaction.categoryId;
    const category = await repositories.categoriesRepository.findById(userId, categoryId);
    assertCategoryFits(category, changes.type ?? transaction.type);
  }
}

/**
 * Manual transactions (Spec Rule 4, DESIGN 6.5). Every function takes the signed-in `userId`
 * first; it comes from the session, never from the request (DESIGN 4.5).
 */
export function createTransactionsService({
  transactionsRepository,
  categoriesRepository,
  usersRepository,
  clock,
}: TransactionsServiceDeps) {
  async function loadTransaction(userId: string, id: Id): Promise<Transaction> {
    const transaction = await transactionsRepository.findById(userId, id);
    if (transaction === null) throw new NotFoundError();
    return transaction;
  }

  return {
    /**
     * Saves a manual transaction (FR-4.1–FR-4.12). A retry with the same `idempotencyKey`
     * returns the first one and creates nothing (FR-4.14, DESIGN 6.4); `created` says which.
     */
    async createTransaction(
      userId: string,
      body: CreateTransactionBody,
    ): Promise<{ transaction: TransactionResponse; created: boolean }> {
      if (body.idempotencyKey !== undefined) {
        const saved = await transactionsRepository.findByIdempotencyKey(
          userId,
          body.idempotencyKey,
        );
        if (saved !== null) return { transaction: toTransactionResponse(saved), created: false };
      }
      const now = clock.now();
      assertDateNotInFuture(body.date, await todayFor(usersRepository, userId, now));
      assertCategoryFits(await categoriesRepository.findById(userId, body.categoryId), body.type);
      const result = await transactionsRepository.insertTransaction(
        buildNewTransaction(userId, body, now),
      );
      return { transaction: toTransactionResponse(result.transaction), created: result.created };
    },

    /** One page of the list, filtered by dates, category and a search (FR-5.10, DESIGN 6.3). */
    async listTransactions(
      userId: string,
      query: ListTransactionFiltersQuery,
    ): Promise<TransactionListResponse> {
      const { limit, cursor, ...filters } = query;
      const page = await transactionsRepository.listPage(userId, { limit, cursor }, filters);
      return { items: page.items.map(toTransactionResponse), nextCursor: page.nextCursor };
    },

    /** Payees used before that start with `q`, most recently used first (FR-4.13). */
    async suggestPayees(userId: string, q: string): Promise<PayeeSuggestionsResponse> {
      return { payees: await transactionsRepository.findPayees(userId, q) };
    },

    async getTransaction(userId: string, id: Id): Promise<TransactionResponse> {
      return toTransactionResponse(await loadTransaction(userId, id));
    },

    /**
     * Edits a manual transaction (FR-5.1). Bill and lending ones → 422 (Spec Rule 9). A new type
     * needs a category of that type (FR-4.4); a stale `version` → 409 (DESIGN 4.7).
     */
    async updateTransaction(
      userId: string,
      id: Id,
      body: UpdateTransactionBody,
    ): Promise<TransactionResponse> {
      const now = clock.now();
      const transaction = await loadTransaction(userId, id);
      assertManual(transaction);
      const changes = buildTransactionChanges(body, now);
      await checkChanges({ categoriesRepository, usersRepository }, transaction, { changes, now });
      const updated = await transactionsRepository.updateTransaction(
        transaction,
        body.version,
        changes,
      );
      return toTransactionResponse(updated);
    },
  };
}

export type TransactionsTrashService = ReturnType<typeof createTransactionsTrashService>;

/**
 * The Trash (FR-9.25–FR-9.27, D-15): delete moves a manual transaction there, restore brings it
 * back unchanged, permanent delete removes it. MongoDB empties it after 30 days (TTL index).
 */
export function createTransactionsTrashService({
  transactionsRepository,
  clock,
}: Pick<TransactionsServiceDeps, "transactionsRepository" | "clock">) {
  async function loadTrashed(userId: string, id: Id) {
    const transaction = await transactionsRepository.findIncludingTrash(userId, id);
    if (transaction === null) throw new NotFoundError();
    assertInTrash(transaction);
    return transaction;
  }

  return {
    async moveToTrash(
      userId: string,
      id: Id,
      version: number,
    ): Promise<TrashedTransactionResponse> {
      const transaction = await transactionsRepository.findById(userId, id);
      if (transaction === null) throw new NotFoundError();
      assertManual(transaction);
      const now = clock.now();
      const change = { deletedAt: now, now };
      const trashed = await transactionsRepository.setDeletedAt(transaction, version, change);
      return toTrashedTransactionResponse({ ...trashed, deletedAt: now });
    },

    async listTrash(userId: string, query: ListTransactionsQuery): Promise<TrashListResponse> {
      const page = await transactionsRepository.listTrashPage(userId, query);
      const items = page.items.map((item) => {
        assertInTrash(item);
        return toTrashedTransactionResponse(item);
      });
      return { items, nextCursor: page.nextCursor };
    },

    async restore(userId: string, id: Id, version: number): Promise<TransactionResponse> {
      const transaction = await loadTrashed(userId, id);
      const change = { deletedAt: null, now: clock.now() };
      return toTransactionResponse(
        await transactionsRepository.setDeletedAt(transaction, version, change),
      );
    },

    async deletePermanently(
      userId: string,
      id: Id,
      version: number,
    ): Promise<DeletedTransactionResponse> {
      const transaction = await loadTrashed(userId, id);
      await transactionsRepository.deletePermanently(transaction, version);
      return { id };
    },
  };
}
