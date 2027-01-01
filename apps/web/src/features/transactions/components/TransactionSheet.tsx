import { formatListDate, type TransactionResponse } from "@money-manager/shared";
import { Link } from "react-router";
import { Amount } from "@/components/Amount.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { useCategories } from "@/features/categories/api.js";
import { useDeleteTransaction } from "../use-delete-transaction.js";
import { TransactionFormOnDemand } from "./TransactionFormOnDemand.js";

const SOURCE_NOTES = {
  bill: "This is a bill payment. To change or undo it, open the bill on Plan.",
  lending: "This comes from a lending record. To change it, open the record.",
} as const;

/** A bill or lending transaction, read-only: its source owns it (Spec Rule 9). */
function SourceDetails({ transaction }: { transaction: TransactionResponse }) {
  const { data: categories } = useCategories();
  const category = categories?.find((c) => (c.id as string) === transaction.categoryId);
  const kind = transaction.source.kind === "bill" ? "bill" : "lending";
  return (
    <div className="flex flex-col gap-3 pb-2">
      <Amount paise={transaction.amount} variant={transaction.type} />
      <p className="text-body text-text">
        {[category?.name, formatListDate(transaction.date), transaction.payee, transaction.note]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p className="text-caption text-text-muted">{SOURCE_NOTES[kind]}</p>
      {transaction.source.recordId !== undefined && (
        <Link
          to={`/plan/lending/${transaction.source.recordId}`}
          className="inline-flex min-h-11 items-center self-start text-label text-primary"
        >
          Open lending record
        </Link>
      )}
    </div>
  );
}

interface TransactionSheetProps {
  transaction: TransactionResponse | null;
  onClose: () => void;
}

/**
 * Opens a transaction from the list (UI.md 2.2): a manual one in the same form as Add,
 * prefilled, with Delete; a bill or lending one read-only.
 */
export function TransactionSheet({ transaction, onClose }: TransactionSheetProps) {
  const deleteTransaction = useDeleteTransaction();
  const manual = transaction?.source.kind === "manual";
  return (
    <ResponsiveDrawer
      open={transaction !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={manual ? "Edit transaction" : "Transaction"}
    >
      {transaction !== null &&
        (manual ? (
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
