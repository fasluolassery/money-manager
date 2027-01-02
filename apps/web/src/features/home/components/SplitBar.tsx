import type { Paise } from "@money-manager/shared";
import { cn } from "@/lib/utils.js";

/** Each part a little lighter than the one before, and all at least 3:1 on a card (UI.md 8). */
const SHADES = ["", "opacity-90", "opacity-80", "opacity-75", "opacity-70", "opacity-65"];

/** One bar split by spending. Decorative: the list under it has the same amounts in words. */
export function SplitBar({ parts }: { parts: { key: string; paise: Paise }[] }) {
  return (
    <div aria-hidden className="flex h-3 gap-0.5">
      {parts.map(({ key, paise }, index) => (
        <span
          key={key}
          className={cn("min-w-1 rounded-sm bg-primary", SHADES[index])}
          style={{ flexGrow: paise, flexBasis: 0 }}
        />
      ))}
    </div>
  );
}
