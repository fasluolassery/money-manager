import { useEffect, useRef } from "react";
import { useBlocker } from "react-router";

/** What is open over the page, such as a sheet and the calendar on it; the last one is on top. */
const layers: (() => void)[] = [];

/**
 * Going back closes this sheet, dialog or popup instead of leaving the page (UI.md 5.3).
 * `CloseWatcher` hears Android's back button even when there is no page to go back to, as when
 * the installed app has just opened. Elsewhere `useBackClosesTopLayer` does the work.
 */
export function useCloseOnBack(open: boolean, close: () => void) {
  const latest = useRef(close);
  useEffect(() => {
    latest.current = close;
  });
  useEffect(() => {
    if (!open) return;
    const layer = () => latest.current();
    layers.push(layer);
    const watcher = "CloseWatcher" in window ? new CloseWatcher() : null;
    watcher?.addEventListener("close", layer);
    return () => {
      layers.splice(layers.indexOf(layer), 1);
      watcher?.destroy();
    };
  }, [open]);
}

/** Stops a step back in history while something is open, and closes that. Used once, by the shell. */
export function useBackClosesTopLayer() {
  const blocker = useBlocker(({ historyAction }) => historyAction === "POP" && layers.length > 0);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    layers.at(-1)?.();
    blocker.reset();
  }, [blocker]);
}
