import { EmptyState } from "@/components/EmptyState.js";
import { BalanceCard } from "@/features/home/components/BalanceCard.js";
import { useRecentTransactions } from "@/features/transactions/api.js";
import { useOpenAddTransaction } from "@/lib/add-transaction.js";
import { usePageTitle } from "@/lib/use-page-title.js";

/** Home (UI.md 3.1). Before the first transaction it's a friendly empty state (UI.md 2.3). */
export default function HomePage() {
  usePageTitle();
  const openAdd = useOpenAddTransaction();
  const recent = useRecentTransactions();

  if (recent.data?.items.length === 0) {
    return (
      <EmptyState
        message="Let's track your first expense"
        actionLabel="Add your first expense"
        onAction={openAdd}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BalanceCard />
    </div>
  );
}
