import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { TransactionFormOnDemand } from "@/features/transactions/components/TransactionFormOnDemand.js";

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
      {open && <TransactionFormOnDemand onSaved={() => onOpenChange(false)} />}
    </ResponsiveDrawer>
  );
}
