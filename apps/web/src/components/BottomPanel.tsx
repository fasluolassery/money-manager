import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBottomSlot } from "@/lib/bottom-slot.js";

/** The dark part at the bottom of a phone's screen, holding the page's main actions (UI.md 1.3). */
export function BottomPanel({ children }: { children: ReactNode }) {
  const slot = useBottomSlot();
  if (slot === null) return null;
  return createPortal(
    <section
      aria-label="Actions"
      // It reaches up over the page's last 30px, so the page shows behind its round corners.
      className="relative z-10 -mt-[var(--radius-sheet)] flex items-center gap-3 rounded-t-[var(--radius-sheet)] px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] on-panel"
    >
      {children}
    </section>,
    slot,
  );
}
