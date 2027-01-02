import { ICON_COLOURS, type IconLook } from "@money-manager/shared/icons";
import type { ReactNode } from "react";
import { IconTile } from "@/components/icon-tile/index.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { Button } from "@/components/ui/button.js";
import { cn } from "@/lib/utils.js";
import { ICON_GROUPS } from "./icon-groups.js";

const capitalised = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

interface ChoiceProps {
  label: string;
  selected: boolean;
  onSelect: () => void;
  children: ReactNode;
}

function Choice({ label, selected, onSelect, children }: ChoiceProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={label}
      aria-pressed={selected}
      className={cn(
        "flex size-11 items-center justify-center rounded-md hover:bg-surface-muted",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        selected && "bg-primary-soft ring-2 ring-primary",
      )}
    >
      {children}
    </button>
  );
}

function ChoiceGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label}>
      <h3 className="mb-1 text-caption text-text-muted">{label}</h3>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-1">{children}</div>
    </section>
  );
}

interface IconPickerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: IconLook;
  onChange: (look: IconLook) => void;
}

/**
 * Chooses an icon and its colour separately (UI.md 5.4). Each tap applies straight away, so the
 * icons always show in the chosen colour; Done closes the picker.
 */
export function IconPicker({ open, onOpenChange, value, onChange }: IconPickerProps) {
  return (
    <ResponsiveDrawer open={open} onOpenChange={onOpenChange} title="Choose an icon">
      <div className="flex flex-col gap-4">
        <ChoiceGroup label="Colour">
          {ICON_COLOURS.map((colour) => (
            <Choice
              key={colour}
              label={capitalised(colour)}
              selected={colour === value.colour}
              onSelect={() => onChange({ ...value, colour })}
            >
              <IconTile icon={value.icon} colour={colour} />
            </Choice>
          ))}
        </ChoiceGroup>
        <div className="-mx-0.5 flex flex-col md:max-h-72 gap-4 overflow-y-auto p-0.5">
          {ICON_GROUPS.map((group) => (
            <ChoiceGroup key={group.label} label={group.label}>
              {group.icons.map((icon) => (
                <Choice
                  key={icon}
                  label={capitalised(icon)}
                  selected={icon === value.icon}
                  onSelect={() => onChange({ ...value, icon })}
                >
                  <IconTile icon={icon} colour={value.colour} />
                </Choice>
              ))}
            </ChoiceGroup>
          ))}
        </div>
        <Button type="button" size="lg" onClick={() => onOpenChange(false)}>
          Done
        </Button>
      </div>
    </ResponsiveDrawer>
  );
}
