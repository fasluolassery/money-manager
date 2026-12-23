import { type BillDetailResponse, formatListDate } from "@money-manager/shared";
import { ConfirmDialog } from "@/components/ConfirmDialog.js";

export type BillConfirm = "undo" | "delete" | null;

interface BillDialogsProps {
  bill: BillDetailResponse;
  confirm: BillConfirm;
  onClose: () => void;
  onUndo: () => void;
  onDelete: () => void;
}

/** What undoing the latest cycle does, in words (FR-7.19, UI.md 9.2). */
function undoDescription(bill: BillDetailResponse): string {
  const latest = bill.cycles[0];
  if (latest === undefined) return "";
  const date = formatListDate(latest.dueDate);
  return latest.status === "paid"
    ? `Its expense is removed, and the bill is due again on ${date}.`
    : `The bill is due again on ${date}.`;
}

/**
 * The bill's confirmations (UI.md 7.1, 9.2): undoing the latest cycle, and deleting the bill,
 * which keeps its past payments as transactions (FR-7.17).
 */
export function BillDialogs({ bill, confirm, onClose, onUndo, onDelete }: BillDialogsProps) {
  const close = (open: boolean) => {
    if (!open) onClose();
  };
  const latest = bill.cycles[0];
  return (
    <>
      <ConfirmDialog
        open={confirm === "undo"}
        onOpenChange={close}
        title={
          latest?.status === "paid"
            ? `Undo the ${formatListDate(latest.dueDate)} payment?`
            : "Undo the latest skip?"
        }
        description={undoDescription(bill)}
        confirmLabel="Undo latest cycle"
        onConfirm={onUndo}
      />
      <ConfirmDialog
        open={confirm === "delete"}
        onOpenChange={close}
        title={`Delete ${bill.name}?`}
        description="Its past payments stay in your transactions. This can't be undone."
        confirmLabel="Delete bill"
        onConfirm={onDelete}
      />
    </>
  );
}
