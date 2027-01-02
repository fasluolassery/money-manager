import { type ComponentProps, lazy, Suspense, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton.js";

type Form = typeof import("./AddTransactionForm.js").AddTransactionForm;

let loadedForm: Form | undefined;

// On demand, so the form and its date picker never hold up a page's first load (DESIGN 8.10, 12).
async function loadForm(): Promise<{ default: Form }> {
  const { AddTransactionForm } = await import("./AddTransactionForm.js");
  loadedForm = AddTransactionForm;
  return { default: AddTransactionForm };
}

const LazyForm = lazy(loadForm);

/** Starts loading the form before the first tap on Add, so the sheet opens with it ready. */
export function preloadAddTransactionForm(): void {
  void loadForm();
}

/**
 * The Add and edit form, downloaded the first time a sheet shows it. Once loaded, it is drawn
 * directly: `lazy` would still show the placeholder first, and the sheet would jump in size.
 */
export function TransactionFormOnDemand(props: ComponentProps<Form>) {
  // Chosen once, so the form isn't replaced, and its typing lost, when loading finishes.
  const [Form] = useState(() => loadedForm ?? LazyForm);
  return (
    <Suspense fallback={<Skeleton className="h-[33rem] w-full" aria-label="Loading" />}>
      <Form {...props} />
    </Suspense>
  );
}
