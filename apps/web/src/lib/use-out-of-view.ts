import { type RefObject, useEffect, useRef } from "react";

/** Tells `onChange` when the element scrolls fully out of view, and when it returns. */
export function useOutOfView(
  ref: RefObject<HTMLElement | null>,
  onChange: (outOfView: boolean) => void,
) {
  const latest = useRef(onChange);
  latest.current = onChange;

  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      const last = entries.at(-1);
      if (last !== undefined) latest.current(!last.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
}
