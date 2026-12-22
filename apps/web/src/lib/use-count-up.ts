import { useEffect, useRef, useState } from "react";
import { duration } from "./motion.js";

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * A number that counts from its old value to a new one over `slow` (UI.md 6.3). The first value
 * shows at once, so nothing counts on page load, and with reduced motion every change is instant.
 */
export function useCountUp(target: number): number {
  const [shown, setShown] = useState(target);
  const previous = useRef(target);

  useEffect(() => {
    const from = previous.current;
    previous.current = target;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (from === target || reduced) {
      setShown(target);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const progress = Math.min((now - start) / (duration.slow * 1000), 1);
      setShown(Math.round(from + (target - from) * easeOut(progress)));
      if (progress < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}
