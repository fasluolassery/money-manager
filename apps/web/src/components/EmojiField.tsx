import { useState } from "react";
import { EmojiPicker } from "@/components/emoji-picker/index.js";
import { Button } from "@/components/ui/button.js";

interface EmojiFieldProps {
  /** What the emoji is for, e.g. "Emoji" for a category or "Icon" for a goal. */
  label: string;
  value: string;
  onChange: (emoji: string) => void;
  disabled: boolean;
}

/** A chosen emoji; tapping it opens the emoji picker (UI.md 5.4). */
export function EmojiField({ label, value, onChange, disabled }: EmojiFieldProps) {
  const [picking, setPicking] = useState(false);
  return (
    <div className="flex items-center gap-3">
      <Button
        type="button"
        variant="secondary"
        aria-label={`${label}: ${value}. Change`}
        onClick={() => setPicking(true)}
        disabled={disabled}
      >
        <span className="text-heading" aria-hidden>
          {value}
        </span>
      </Button>
      <span className="text-body text-text-muted">{label}</span>
      <EmojiPicker open={picking} onOpenChange={setPicking} value={value} onChange={onChange} />
    </div>
  );
}
