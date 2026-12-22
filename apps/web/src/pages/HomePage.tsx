import { BalanceCard } from "@/features/home/components/BalanceCard.js";
import { usePageTitle } from "@/lib/use-page-title.js";

export default function HomePage() {
  usePageTitle();
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BalanceCard />
    </div>
  );
}
