import type { TransactionResponse } from "@money-manager/shared";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { useDeleteTransaction } from "../use-delete-transaction.js";
import { SourceDetails } from "./SourceDetails.js";
import { TransactionFormOnDemand } from "./TransactionFormOnDemand.js";

const TITLES = { manual: "Edit transaction", bill: "Bill payment", lending: "Lending" } as const;

interface TransactionSheetProps {
  transaction: TransactionResponse | null;
  onClose: () => void;
}

/**
 * Opens a transaction from the list (UI.md 2.2): a manual one to change or delete, a bill
 * or lending one read-only.
 */
export function TransactionSheet({ transaction, onClose }: TransactionSheetProps) {
  const deleteTransaction = useDeleteTransaction();
  const kind = transaction?.source.kind ?? "manual";
  return (
    <ResponsiveDrawer
      open={transaction !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={TITLES[kind]}
    >
      {transaction !== null &&
        (kind === "manual" ? (
          <TransactionFormOnDemand
            key={`${transaction.id}-${transaction.version}`}
            transaction={transaction}
            onSaved={onClose}
            onDelete={() => {
              onClose();
              deleteTransaction(transaction);
            }}
          />
        ) : (
          <SourceDetails transaction={transaction} />
        ))}
    </ResponsiveDrawer>
  );
}
