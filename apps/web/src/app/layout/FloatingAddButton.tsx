import { Plus } from "lucide-react";
import { m } from "motion/react";
import { Button } from "@/components/ui/button.js";
import { stepAside } from "@/lib/motion.js";
import { cn } from "@/lib/utils.js";

interface FloatingAddButtonProps {
  onAdd: () => void;
  hidden: boolean;
  onShow: () => void;
}

/**
 * The phone's Add button (FR-12.2). While hidden it can still be reached with the keyboard or a
 * screen reader, and focusing it brings it back.
 */
export function FloatingAddButton({ onAdd, hidden, onShow }: FloatingAddButtonProps) {
  return (
    // safe-area-inset-bottom so the button clears the iOS home indicator
    <m.div
      variants={stepAside}
      initial={false}
      animate={hidden ? "hidden" : "visible"}
      onFocus={onShow}
      className={cn(
        "fixed right-4 z-10 bottom-[calc(5.25rem_+_env(safe-area-inset-bottom,0px))]",
        hidden && "pointer-events-none",
      )}
    >
      <Button variant="fab" size="icon" aria-label="Add transaction" onClick={onAdd}>
        <Plus className="icon-nav" aria-hidden />
      </Button>
    </m.div>
  );
}
