import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button.js";

interface TopBarProps {
  onAdd: () => void;
}

/** The laptop's top bar: only the Add button, since the sidebar has the name (UI.md 3.8). */
export function TopBar({ onAdd }: TopBarProps) {
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-end border-b border-border bg-background pl-4 pr-[calc(1rem_+_env(safe-area-inset-right,0px))]">
      <Button variant="primary" size="sm" onClick={onAdd}>
        <Plus className="icon-content mr-1" aria-hidden />
        Add
      </Button>
    </header>
  );
}
