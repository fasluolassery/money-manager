import { lazy, Suspense } from "react";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { Skeleton } from "@/components/ui/skeleton.js";

// Lazy, so the form and its date picker stay out of the initial bundle (DESIGN 8.10, 12).
const loadForm = () => import("@/features/transactions/components/AddTransactionForm.js");
const AddTransactionForm = lazy(async () => ({ default: (await loadForm()).AddTransactionForm }));

/** Starts loading the form before the first tap on Add, so the sheet opens with it ready. */
export function preloadAddTransactionForm(): void {
  void loadForm();
}

interface AddTransactionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * The Add sheet: a drawer below `md`, a dialog from `md` up (UI.md 4.8). The form mounts each
 * time the sheet opens, so every opening starts empty with a fresh retry key (FR-4.14).
 */
export function AddTransactionDrawer({ open, onOpenChange }: AddTransactionDrawerProps) {
  return (
    <ResponsiveDrawer open={open} onOpenChange={onOpenChange} title="Add transaction">
      {open && (
        <Suspense fallback={<Skeleton className="h-64 w-full" aria-label="Loading" />}>
          <AddTransactionForm onSaved={() => onOpenChange(false)} />
        </Suspense>
      )}
    </ResponsiveDrawer>
  );
}
