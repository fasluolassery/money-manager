import { ICON_COLOURS, ICON_NAMES, type IconColour } from "@money-manager/shared/icons";
import { IconTile } from "@/components/icon-tile/index.js";

/** Goes round the colours, so the grid shows each of them several times. */
const colourAt = (index: number): IconColour =>
  ICON_COLOURS[index % ICON_COLOURS.length] ?? "slate";

export function IconsSection() {
  return (
    <section>
      <h2 className="text-heading mb-4">Icons and icon colours (UI.md 4.1, 4.6)</h2>
      <div className="mb-6 flex flex-wrap gap-4">
        {ICON_COLOURS.map((colour) => (
          <div key={colour} className="w-16 text-center">
            <IconTile icon="tag" colour={colour} />
            <p className="text-caption text-text-muted mt-1">{colour}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-4 sm:grid-cols-8 lg:grid-cols-11">
        {ICON_NAMES.map((icon, index) => (
          <div key={icon} className="text-center">
            <IconTile icon={icon} colour={colourAt(index)} />
            <p className="text-caption text-text-muted mt-1">{icon}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
