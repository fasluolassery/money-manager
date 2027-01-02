import { type MouseEvent, type PointerEvent, useRef, useState } from "react";

/** A release past this much of the row's width deletes it (UI.md 6.3). */
const DELETE_SHARE = 0.4;
/** A finger that moved less than this is still tapping. */
const TAP_PX = 10;

interface Swipe {
  x: number;
  y: number;
  /** How far left the row is, in px; 0 until the finger clearly moves sideways. */
  by: number;
}

/**
 * Swiping a row left with a finger deletes it past 40% of its width; before that it goes back
 * (UI.md 2.2, 6.3). Moving up or down stays the browser's own scrolling, which cancels the swipe.
 * `onDelete` gets what puts the row back when deleting fails.
 */
export function useSwipeToDelete(onDelete: (putBack: () => void) => void) {
  const swipe = useRef<Swipe | null>(null);
  const swiped = useRef(false);
  const [offset, setOffset] = useState(0);
  const [moving, setMoving] = useState(false);

  function release(event: PointerEvent<HTMLElement>, cancelled: boolean) {
    const by = swipe.current?.by ?? 0;
    swipe.current = null;
    setMoving(false);
    const width = event.currentTarget.offsetWidth;
    if (cancelled || by <= width * DELETE_SHARE) return setOffset(0);
    setOffset(width);
    onDelete(() => setOffset(0));
  }

  const handlers = {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      swiped.current = false;
      if (event.pointerType !== "touch" || !event.isPrimary || offset > 0) return;
      swipe.current = { x: event.clientX, y: event.clientY, by: 0 };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const start = swipe.current;
      if (start === null) return;
      const left = start.x - event.clientX;
      const sideways = left > TAP_PX && left > Math.abs(event.clientY - start.y);
      if (!swiped.current && !sideways) return;
      swiped.current = true;
      start.by = Math.max(0, left);
      setMoving(true);
      setOffset(start.by);
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => release(event, false),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => release(event, true),
    /** The end of a swipe isn't a tap. */
    onClickCapture(event: MouseEvent<HTMLElement>) {
      if (!swiped.current) return;
      swiped.current = false;
      event.preventDefault();
      event.stopPropagation();
    },
  };
  return { offset, moving, handlers };
}
