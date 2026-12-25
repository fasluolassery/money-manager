import type { CategoryResponse } from "@money-manager/shared";
import { Lock, Plus } from "lucide-react";
import { useState } from "react";
import { BackLink } from "@/components/BackLink.js";
import { ErrorState } from "@/components/ErrorState.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Button } from "@/components/ui/button.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useCategories } from "@/features/categories/api.js";
import { CategoryFormSheet } from "@/features/categories/components/CategoryFormSheet.js";
import { DeleteCategoryDialog } from "@/features/categories/components/DeleteCategoryDialog.js";
import { useDeleteCategoryFlow } from "@/features/categories/use-delete-category.js";
import { ApiError } from "@/lib/api-client.js";
import { SINGLE_COLUMN_CLASS } from "@/lib/card-list.js";
import { useDelayedLoading } from "@/lib/use-delayed-loading.js";
import { usePageTitle } from "@/lib/use-page-title.js";

const GROUPS = [
  { title: "Expense", type: "expense" },
  { title: "Income", type: "income" },
  { title: "Built in", type: "both" },
] as const;

const ROW = "flex min-h-12 w-full items-center gap-3 rounded-md px-2 text-left text-body text-text";

function CategoryRow({ category, onEdit }: { category: CategoryResponse; onEdit: () => void }) {
  const label = (
    <>
      <IconTile icon={category.icon} colour={category.colour} />
      <span className="flex-1 truncate">{category.name}</span>
    </>
  );
  if (category.builtIn) {
    return (
      <li className={ROW}>
        {label}
        <Lock aria-label="Built in, can't be changed" className="icon-content text-text-muted" />
      </li>
    );
  }
  return (
    <li>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${category.name}`}
        className={`${ROW} hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      >
        {label}
      </button>
    </li>
  );
}

function CategoryGroups({ categories }: { categories: CategoryResponse[] }) {
  const [editing, setEditing] = useState<CategoryResponse | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const deletion = useDeleteCategoryFlow(() => setFormOpen(false));
  const openForm = (category: CategoryResponse | null) => {
    setEditing(category);
    setFormOpen(true);
  };
  return (
    <>
      <Button type="button" className="self-start" onClick={() => openForm(null)}>
        <Plus aria-hidden className="icon-content" />
        Add category
      </Button>
      {GROUPS.map(({ title, type }) => (
        <section key={type} className="flex flex-col gap-1">
          <h2 className="px-2 text-caption text-text-muted">{title}</h2>
          <ul className="flex flex-col">
            {categories
              .filter((c) => c.type === type)
              .map((category) => (
                <CategoryRow
                  key={category.id}
                  category={category}
                  onEdit={() => openForm(category)}
                />
              ))}
          </ul>
        </section>
      ))}
      <CategoryFormSheet
        category={editing}
        open={formOpen}
        onOpenChange={setFormOpen}
        onDelete={deletion.start}
      />
      <DeleteCategoryDialog flow={deletion} categories={categories} />
    </>
  );
}

/** Settings → Categories (FR-5.5): by type, each with its icon; Lending is built in and locked. */
export default function SettingsCategoriesPage() {
  usePageTitle("Categories");
  const { data, isPending, error, refetch } = useCategories();
  const showSkeleton = useDelayedLoading(isPending);
  return (
    <div className={`flex flex-col gap-6 ${SINGLE_COLUMN_CLASS}`}>
      <div className="flex flex-col">
        <BackLink to="/settings" label="Settings" />
        <h1 className="text-title text-text">Categories</h1>
      </div>
      {data !== undefined ? (
        <CategoryGroups categories={data} />
      ) : isPending ? (
        showSkeleton && <Skeleton className="h-64 w-full" aria-label="Loading" />
      ) : (
        <ErrorState
          requestId={error instanceof ApiError ? error.requestId : undefined}
          onRetry={() => void refetch()}
        />
      )}
    </div>
  );
}
