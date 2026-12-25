import type { BillResponse, CategoryResponse, IconLook } from "@money-manager/shared";

/** While the categories are loading, a bill shows as a plain bill. */
const LOADING_LOOK: IconLook = { icon: "receipt", colour: "slate" };

/** A bill looks like its category (UI.md 3.5). */
export function billLook(
  bill: Pick<BillResponse, "categoryId">,
  categories: readonly CategoryResponse[] | undefined,
): IconLook {
  const category = categories?.find(({ id }) => (id as string) === bill.categoryId);
  return category === undefined ? LOADING_LOOK : { icon: category.icon, colour: category.colour };
}
