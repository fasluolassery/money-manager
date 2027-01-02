import { createContext, useContext } from "react";

/**
 * Where a page's bottom part is drawn: under the scrolling page, on phones only. It's null on
 * laptops, where the same actions sit beside the page's title (UI.md 1.3, 4.8).
 */
export const BottomSlotContext = createContext<HTMLElement | null>(null);

export function useBottomSlot(): HTMLElement | null {
  return useContext(BottomSlotContext);
}
