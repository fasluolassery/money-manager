import { useState } from "react";
import { toast } from "sonner";
import { RadioGroup } from "@/components/RadioGroup.js";
import { ResponsiveDrawer } from "@/components/ResponsiveDrawer.js";
import { readThemeChoice, setThemeChoice, THEME_CHOICES, type ThemeChoice } from "@/lib/theme.js";

/** What each theme choice is called in Settings (UI.md 3.7). */
export const THEME_LABELS: Record<ThemeChoice, string> = {
  system: "Follow device",
  light: "Light",
  dark: "Dark",
};

const OPTIONS = THEME_CHOICES.map((choice) => ({ value: choice, label: THEME_LABELS[choice] }));
const isThemeChoice = (value: string): value is ThemeChoice =>
  (THEME_CHOICES as readonly string[]).includes(value);

/** Reads and changes this device's theme; the row shows the current choice. */
export function useThemeChoice() {
  const [choice, setChoice] = useState<ThemeChoice>(readThemeChoice);
  function change(next: string) {
    if (!isThemeChoice(next)) return;
    setThemeChoice(next);
    setChoice(next);
    toast.success("Settings saved");
  }
  return { choice, change };
}

interface ThemeSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  choice: ThemeChoice;
  onChange: (choice: string) => void;
}

/** Follow device, light or dark, remembered on this device only (FR-12.7). */
export function ThemeSheet({ open, onOpenChange, choice, onChange }: ThemeSheetProps) {
  return (
    <ResponsiveDrawer open={open} onOpenChange={onOpenChange} title="Theme">
      <RadioGroup
        label="Theme on this device"
        options={OPTIONS}
        value={choice}
        onChange={(next) => {
          onChange(next);
          onOpenChange(false);
        }}
      />
    </ResponsiveDrawer>
  );
}
