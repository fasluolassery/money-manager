import type * as React from "react";
import { Button } from "@/components/ui/button.js";

interface SheetSubmitProps {
  children: React.ReactNode;
  busy: boolean;
  disabled?: boolean;
  /** Says why the button is off; its line stays when empty, so nothing moves as it changes. */
  hint?: string;
}

/**
 * The main button of a form in a `ResponsiveDrawer`. On a phone it stays at the bottom of the
 * sheet while the fields scroll behind it, so it is in sight with the keyboard open (UI.md 5.3).
 * Its 1px edge hides the hairlines that rounding leaves where the fields scroll behind it.
 */
export function SheetSubmit({ children, busy, disabled, hint }: SheetSubmitProps) {
  return (
    <div className="flex flex-col gap-1 max-md:sticky max-md:-bottom-2 max-md:z-10 max-md:-mx-4 max-md:-my-2 max-md:bg-surface max-md:px-4 max-md:py-2 max-md:shadow-[0_0_0_1px_var(--surface)]">
      {hint !== undefined && (
        <p aria-live="polite" className="min-h-4 text-center text-caption text-text-muted">
          {hint}
        </p>
      )}
      <Button type="submit" size="lg" busy={busy} disabled={disabled}>
        {children}
      </Button>
    </div>
  );
}
