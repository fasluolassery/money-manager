import { useEffect, useRef } from "react";

/**
 * Calls `loadMore` when the returned element scrolls into view: infinite scroll for a paged list
 * (DESIGN 6.3). Without IntersectionObserver nothing happens, and the list's button still works.
 */
export function useLoadMore(loadMore: () => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const latest = useRef(loadMore);
  latest.current = loadMore;

  useEffect(() => {
    const element = ref.current;
    if (!enabled || element === null || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) latest.current();
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [enabled]);

  return ref;
}
