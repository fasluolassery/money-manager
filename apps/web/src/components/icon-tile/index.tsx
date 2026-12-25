import type { IconColour, IconName } from "@money-manager/shared/icons";
import { cn } from "@/lib/utils.js";
import { ICON_PATHS } from "./icon-paths.js";

/** Written out in full so Tailwind finds the classes. */
const TILE_COLOURS: Record<IconColour, string> = {
  violet: "bg-icon-violet/12 text-icon-violet",
  orange: "bg-icon-orange/12 text-icon-orange",
  teal: "bg-icon-teal/12 text-icon-teal",
  plum: "bg-icon-plum/12 text-icon-plum",
  amber: "bg-icon-amber/12 text-icon-amber",
  pink: "bg-icon-pink/12 text-icon-pink",
  blue: "bg-icon-blue/12 text-icon-blue",
  green: "bg-icon-green/12 text-icon-green",
  slate: "bg-icon-slate/12 text-icon-slate",
};

interface IconTileProps {
  icon: IconName;
  colour: IconColour;
}

/**
 * An icon on a soft tile of its colour (UI.md 4.6, 5.3). Decorative: the name of the category or
 * goal is always next to it, so screen readers skip it.
 */
export function IconTile({ icon, colour }: IconTileProps) {
  const { soft, solid } = ICON_PATHS[icon];
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-sm",
        TILE_COLOURS[colour],
      )}
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-[22px]" aria-hidden="true">
        <path d={soft} opacity={0.35} />
        <path d={solid} />
      </svg>
    </span>
  );
}
