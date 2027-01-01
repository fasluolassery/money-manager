import { type ComponentProps, lazy, Suspense } from "react";
import { Skeleton } from "@/components/ui/skeleton.js";

// Lazy, so the form and its date picker never hold up a page's first load (DESIGN 8.10, 12).
const loadForm = () => import("./AddTransactionForm.js");
const AddTransactionForm = lazy(async () => ({ default: (await loadForm()).AddTransactionForm }));

/** Starts loading the form before the first tap on Add, so the sheet opens with it ready. */
export function preloadAddTransactionForm(): void {
  void loadForm();
}

/** The Add and edit form, downloaded the first time a sheet shows it. */
export function TransactionFormOnDemand(props: ComponentProps<typeof AddTransactionForm>) {
  return (
    <Suspense fallback={<Skeleton className="h-64 w-full" aria-label="Loading" />}>
      <AddTransactionForm {...props} />
    </Suspense>
  );
}
