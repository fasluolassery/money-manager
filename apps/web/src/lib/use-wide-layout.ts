import { useMediaQuery } from "./use-media-query.js";

/** The wide layout: Tailwind's `lg` and up (UI.md 4.8). */
export function useWideLayout(): boolean {
  return useMediaQuery("(min-width: 1024px)");
}
