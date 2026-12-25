import { type UIEvent, useCallback, useRef, useState } from "react";

/** Smaller moves don't count, so a resting finger never makes the button flicker. */
const SCROLL_STEP_PX = 8;

/**
 * Whether something floating over the page should step aside: hidden while the page scrolls down,
 * back when it scrolls up (UI.md 6.3). It's always shown again on another `page`.
 */
export function useHideOnScroll(page: string) {
  const [state, setState] = useState({ page, hidden: false });
  // Reset while rendering, so the new page never shows the old page's answer first.
  if (state.page !== page) setState({ page, hidden: false });
  const last = useRef(0);
  const onScroll = useCallback(
    ({ currentTarget }: UIEvent<HTMLElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = currentTarget;
      // A phone can bounce past either end, which isn't scrolling back.
      const top = Math.max(0, Math.min(scrollTop, scrollHeight - clientHeight));
      if (Math.abs(top - last.current) < SCROLL_STEP_PX) return;
      setState({ page, hidden: top > last.current });
      last.current = top;
    },
    [page],
  );
  const show = useCallback(() => setState({ page, hidden: false }), [page]);
  return { hidden: state.hidden, onScroll, show };
}
