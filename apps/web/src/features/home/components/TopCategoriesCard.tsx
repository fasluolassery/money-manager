import type { HomeResponse } from "@money-manager/shared";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Card } from "@/components/ui/card.js";

/** This month's top 3 spending categories with their share (FR-12.3, UI.md 3.1). */
export function TopCategoriesCard({ categories }: { categories: HomeResponse["topCategories"] }) {
  if (categories.length === 0) return null;
  return (
    <section className="flex flex-col gap-2" aria-labelledby="top-categories">
      <h2 id="top-categories" className="text-heading text-text">
        Top categories
      </h2>
      <Card className="p-4 md:p-5">
        <ul className="flex flex-col gap-3">
          {categories.map((category) => (
            <li key={category.categoryId} className="flex items-center gap-3">
              <IconTile icon={category.icon} colour={category.colour} />
              <span className="flex-1 truncate text-body text-text">{category.name}</span>
              <Amount paise={category.spent} variant="expense" />
              <span className="w-10 text-right text-caption text-text-muted tabular-nums">
                {category.share}%
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
