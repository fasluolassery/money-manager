import { useLayoutEffect, useRef } from "react";

/**
 * Returns focus to the control that opened a sheet or dialog (UI.md 8). Radix only does this for
 * its own Trigger, and ours are opened by state. Pass the result as `onCloseAutoFocus`.
 */
export function useReturnFocus(open: boolean): (event: Event) => void {
  const opener = useRef<Element | null>(null);
  // The content mounts in a later commit, so focus is still on the opener here.
  useLayoutEffect(() => {
    if (open) opener.current = document.activeElement;
  }, [open]);
  return (event) => {
    event.preventDefault();
    if (opener.current instanceof HTMLElement && opener.current.isConnected) opener.current.focus();
  };
}
