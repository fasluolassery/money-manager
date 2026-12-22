import { m, useReducedMotion } from "motion/react";
import { duration, easing } from "@/lib/motion.js";

/**
 * A check mark that draws itself in ~400ms (UI.md 6.4); with "reduce motion" it's already drawn
 * (UI.md 6.5). Decorative: the toast's text says what happened.
 */
export function CelebrationCheck({ animate = true }: { animate?: boolean }) {
  const reduced = useReducedMotion() === true;
  const drawn = !animate || reduced;
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5 text-income"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-animated={drawn ? "false" : "true"}
    >
      <m.path
        d="M5 12.5l4.5 4.5L19 7.5"
        initial={{ pathLength: drawn ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: drawn ? 0 : duration.check, ease: easing.enter }}
      />
    </svg>
  );
}
