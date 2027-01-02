import type { TransactionType } from "@money-manager/shared";
import { useMemo } from "react";
import { useCategories } from "@/features/categories/api.js";
import { useRecentTransactions } from "./api.js";
import { orderCategoriesForAdd } from "./category-order.js";

/** The selected type's categories, most recently used first (FR-4.8). */
export function useCategoryOrder(type: TransactionType) {
  const categories = useCategories();
  const recent = useRecentTransactions();
  const ordered = useMemo(
    () => orderCategoriesForAdd(categories.data ?? [], type, recent.data?.items ?? []),
    [categories.data, type, recent.data],
  );
  return { ordered, query: categories };
}
