import type { CategoryResponse, TransactionResponse, TransactionType } from "@money-manager/shared";

/**
 * The Add sheet's categories (FR-4.8): only the selected type, never the built-in Lending,
 * most recently used first among `recent` (newest first), then the rest alphabetically.
 */
export function orderCategoriesForAdd(
  categories: readonly CategoryResponse[],
  type: TransactionType,
  recent: readonly Pick<TransactionResponse, "categoryId">[],
): CategoryResponse[] {
  const lastUsed = new Map<string, number>();
  recent.forEach((transaction, position) => {
    if (!lastUsed.has(transaction.categoryId)) lastUsed.set(transaction.categoryId, position);
  });
  const rank = (category: CategoryResponse) =>
    lastUsed.get(category.id) ?? Number.POSITIVE_INFINITY;
  return categories
    .filter((category) => category.type === type && !category.builtIn)
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
