import { type CSSProperties, useEffect, useState } from "react";

/** How much of the page's bottom the keyboard covers, in px. */
function measure() {
  const viewport = window.visualViewport;
  // While zoomed in, the visible part is small for another reason than a keyboard.
  if (!viewport || viewport.scale > 1.01) return 0;
  return Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
}

/**
 * Keeps a form's page above the phone's keyboard (UI.md 5.3). Always worked out from the
 * screen as it is now, so the keyboard may open, grow and close in any number of steps.
 */
export function useAboveKeyboard(open: boolean): CSSProperties | undefined {
  const [covered, setCovered] = useState(0);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) return;
    const update = () => setCovered(measure());
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [open]);

  // The page just got shorter: keep the field being typed in within its visible part.
  useEffect(() => {
    if (covered > 0) document.activeElement?.scrollIntoView({ block: "nearest" });
  }, [covered]);

  return covered === 0 ? undefined : { bottom: covered };
}
