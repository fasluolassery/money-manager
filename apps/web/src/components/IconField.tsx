import type { IconLook } from "@money-manager/shared/icons";
import { useState } from "react";
import { IconPicker } from "@/components/icon-picker/index.js";
import { IconTile } from "@/components/icon-tile/index.js";
import { Button } from "@/components/ui/button.js";

interface IconFieldProps {
  value: IconLook;
  onChange: (look: IconLook) => void;
  disabled: boolean;
}

/** The chosen icon in its colour, and a button that opens the icon picker (UI.md 5.4). */
export function IconField({ value, onChange, disabled }: IconFieldProps) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <IconTile icon={value.icon} colour={value.colour} size="lg" />
      <Button
        type="button"
        variant="secondary"
        aria-label={`Change icon: ${value.colour} ${value.icon}`}
        onClick={() => setPicking(true)}
        disabled={disabled}
      >
        Change icon
      </Button>
      <IconPicker open={picking} onOpenChange={setPicking} value={value} onChange={onChange} />
    </div>
  );
}
