import { type CSSProperties, useEffect, useState } from "react";

/** The space kept above a sheet while the keyboard is open, in px. */
const TOP_GAP = 24;

/** How much of the page's bottom the keyboard covers, and how much of the page is in sight. */
function measure() {
  const viewport = window.visualViewport;
  // While zoomed in, the visible part is small for another reason than a keyboard.
  if (!viewport || viewport.scale > 1.01) return { covered: 0, visible: 0 };
  const covered = window.innerHeight - viewport.height - viewport.offsetTop;
  return { covered: Math.max(0, Math.round(covered)), visible: Math.round(viewport.height) };
}

/**
 * Keeps a bottom sheet on top of the phone's keyboard (UI.md 5.3). Always worked out from the
 * screen as it is now, so the keyboard may open, grow and close in any number of steps.
 */
export function useAboveKeyboard(open: boolean): CSSProperties | undefined {
  const [{ covered, visible }, setSpace] = useState({ covered: 0, visible: 0 });

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || !viewport) return;
    const update = () =>
      setSpace((old) => {
        const now = measure();
        return now.covered === old.covered && now.visible === old.visible ? old : now;
      });
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
    };
  }, [open]);

  // The sheet just got shorter: keep the field being typed in within its visible part.
  useEffect(() => {
    if (covered > 0) document.activeElement?.scrollIntoView({ block: "nearest" });
  }, [covered]);

  return covered === 0 ? undefined : { bottom: covered, maxHeight: visible - TOP_GAP };
}
