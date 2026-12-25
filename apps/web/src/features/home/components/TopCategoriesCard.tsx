import type { HomeResponse } from "@money-manager/shared";
import { Amount } from "@/components/Amount.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { SectionCard } from "@/components/SectionCard.js";

/** This month's top 3 spending categories with their share (FR-12.3, UI.md 3.1). */
export function TopCategoriesCard({ categories }: { categories: HomeResponse["topCategories"] }) {
  if (categories.length === 0) return null;
  return (
    <SectionCard title="Top categories">
      <ul className="flex flex-col">
        {categories.map((category) => (
          <li key={category.categoryId} className="flex min-h-12 items-center gap-3">
            <IconTile icon={category.icon} colour={category.colour} />
            <span className="flex-1 truncate text-body text-text">{category.name}</span>
            <Amount paise={category.spent} variant="expense" />
            <span className="w-10 text-right text-caption text-text-muted tabular-nums">
              {category.share}%
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
