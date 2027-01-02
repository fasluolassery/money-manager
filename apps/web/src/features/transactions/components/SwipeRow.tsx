import type { ReactNode } from "react";
import { cn } from "@/lib/utils.js";
import { useSwipeToDelete } from "../use-swipe-to-delete.js";

interface SwipeRowProps {
  onDelete: (putBack: () => void) => void;
  children: ReactNode;
}

/** A row that a finger can swipe left to delete; its page has Delete too (UI.md 2.2). */
export function SwipeRow({ onDelete, children }: SwipeRowProps) {
  const { offset, moving, handlers } = useSwipeToDelete(onDelete);
  return (
    <div className="relative overflow-hidden">
      {offset > 0 && (
        <span
          aria-hidden
          className="absolute inset-0 flex items-center justify-end bg-alert px-4 text-label text-primary-foreground"
        >
          Delete
        </span>
      )}
      <div
        {...handlers}
        style={{ transform: offset > 0 ? `translateX(-${offset}px)` : undefined }}
        className={cn(
          "relative touch-pan-y bg-surface",
          !moving && "motion-safe:transition-transform",
        )}
      >
        {children}
      </div>
    </div>
  );
}
