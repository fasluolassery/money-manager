import { type ComponentProps, type ComponentType, lazy, Suspense, useState } from "react";
import { DialogPageBar } from "@/components/ui/dialog.js";
import { Skeleton } from "@/components/ui/skeleton.js";
import { useMediaQuery } from "@/lib/use-media-query.js";

/**
 * A form downloaded apart from the pages, so it and its date picker never hold up a page's first
 * load (DESIGN 8.10, 12).
 */
interface OnDemand<Props> {
  loaded?: ComponentType<Props>;
  load: () => Promise<{ default: ComponentType<Props> }>;
  Lazy: ComponentType<Props>;
}

function onDemand<Props extends object>(
  download: () => Promise<ComponentType<Props>>,
): OnDemand<Props> {
  const load = async () => {
    form.loaded = await download();
    return { default: form.loaded };
  };
  const form: OnDemand<Props> = { load, Lazy: lazy(load) as ComponentType<Props> };
  return form;
}

/**
 * The form itself once it is loaded: `lazy` would still show the placeholder first, and the sheet
 * would jump in size. Chosen once, so it isn't replaced, and its typing lost, when loading ends.
 */
function useOnDemand<Props>(form: OnDemand<Props>) {
  const [Form] = useState(() => form.loaded ?? form.Lazy);
  return Form;
}

const editForm = onDemand(
  async () => (await import("./EditTransactionForm.js")).EditTransactionForm,
);
const addFlow = onDemand(async () => (await import("./AddFlow.js")).AddFlow);

/** Starts loading the forms before the first tap, so they open ready. */
export function preloadTransactionForms(): void {
  void addFlow.load();
  void editForm.load();
}

const loadingForm = <Skeleton className="h-[33rem] w-full" aria-label="Loading" />;

/** The form of the edit sheet. */
export function TransactionFormOnDemand(props: ComponentProps<typeof editForm.Lazy>) {
  const Form = useOnDemand(editForm);
  return (
    <Suspense fallback={loadingForm}>
      <Form {...props} />
    </Suspense>
  );
}

/** The Add page, or its window on a laptop. While it loads, the page can still be closed. */
export function AddFlowOnDemand(props: { onSaved: () => void }) {
  const Form = useOnDemand(addFlow);
  const isLaptop = useMediaQuery("(min-width: 768px)");
  return (
    <Suspense
      fallback={isLaptop ? loadingForm : <DialogPageBar button="Close">{null}</DialogPageBar>}
    >
      <Form {...props} />
    </Suspense>
  );
}
