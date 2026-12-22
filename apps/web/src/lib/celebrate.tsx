import { type ExternalToast, toast } from "sonner";
import { CelebrationCheck } from "@/components/CelebrationCheck.js";
import { duration } from "./motion.js";

/** `big` for a goal completed or a lending record settled; `small` for a bill paid on time. */
export type CelebrationSize = "big" | "small";

/** canvas-confetti draws at about 60 frames a second. */
const FRAMES_PER_SECOND = 60;
const PALETTE_SIZE = 7;

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The chart palette for the current theme (UI.md 4.1), as canvas-confetti needs hex colours. */
function paletteColours(): string[] {
  const style = getComputedStyle(document.documentElement);
  return Array.from({ length: PALETTE_SIZE }, (_, i) =>
    style.getPropertyValue(`--chart-${i + 1}`).trim(),
  ).filter((colour) => colour !== "");
}

/**
 * A ~1.2s confetti burst on its own canvas, which taps and scrolls pass straight through and
 * which goes once the burst ends (UI.md 6.4, 6.5). canvas-confetti is fetched on first use
 * (UI.md 6.1).
 */
async function burst(): Promise<void> {
  const { default: confetti } = await import("canvas-confetti");
  const canvas = document.createElement("canvas");
  canvas.className = "pointer-events-none fixed inset-0 z-50 h-full w-full";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  try {
    const fire = confetti.create(canvas, { resize: true, disableForReducedMotion: true });
    await fire({
      particleCount: 90,
      spread: 75,
      origin: { y: 0.7 },
      ticks: Math.round(duration.confetti * FRAMES_PER_SECOND),
      colors: paletteColours(),
    });
  } finally {
    canvas.remove();
  }
}

/**
 * Celebrates a good moment, never spending (UI.md 6.4, D-24, D-25). The message is a toast, which
 * screen readers announce. `small` draws a check mark in the toast; `big` bursts confetti first,
 * then shows the message. With "reduce motion" there's no confetti and the check mark is still.
 */
export function celebrate(size: CelebrationSize, message: string, options: ExternalToast = {}) {
  const reduced = prefersReducedMotion();
  const show = (animate: boolean) =>
    toast.success(message, { ...options, icon: <CelebrationCheck animate={animate} /> });
  if (size === "small" || reduced) return void show(size === "small" && !reduced);
  void burst()
    .catch(() => undefined)
    .finally(() => show(false));
}
