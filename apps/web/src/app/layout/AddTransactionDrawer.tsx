import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { AddFlowOnDemand } from "@/features/transactions/components/TransactionFormOnDemand.js";

interface AddTransactionDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Adding: a page of its own below `md`, a dialog from `md` up (UI.md 4.8). The form mounts each
 * time it opens, so every opening starts empty with a fresh retry key (FR-4.14).
 */
export function AddTransactionDrawer({ open, onOpenChange }: AddTransactionDrawerProps) {
  return (
    <ResponsiveDrawer open={open} onOpenChange={onOpenChange} title="Add transaction" ownBar>
      {open && <AddFlowOnDemand onSaved={() => onOpenChange(false)} />}
    </ResponsiveDrawer>
  );
}
