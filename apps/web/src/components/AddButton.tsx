import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button.js";
import { useOpenAddTransaction } from "@/lib/add-transaction.js";
import { useBottomSlot } from "@/lib/bottom-slot.js";

/** Add in a page's bottom part: alone and wide, or round beside other actions (FR-12.2). */
export function AddButton({ size }: { size: "wide" | "round" }) {
  const openAdd = useOpenAddTransaction();
  // On laptops the sidebar has it.
  if (useBottomSlot() === null) return null;
  if (size === "wide") {
    return (
      <Button size="lg" className="flex-1" onClick={openAdd}>
        Add expense
      </Button>
    );
  }
  return (
    <Button size="icon" className="size-12 shrink-0" aria-label="Add expense" onClick={openAdd}>
      <Plus aria-hidden className="icon-nav" />
    </Button>
  );
}
