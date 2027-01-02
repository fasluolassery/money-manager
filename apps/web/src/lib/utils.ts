import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The type styles in UI.md 4.2 (`text-label` and so on, styles.css). Without this list
 * tailwind-merge takes them for text colours and drops them when a colour follows.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "amount-hero",
            "amount-xl",
            "display",
            "title",
            "heading",
            "body",
            "label",
            "caption",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
