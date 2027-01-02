import type * as React from "react";
import { Button } from "@/components/ui/button.js";

interface SheetSubmitProps {
  children: React.ReactNode;
  busy: boolean;
  disabled?: boolean;
  /** Says why the button is off; its line stays when empty, so nothing moves as it changes. */
  hint?: string;
  /** Deletes what the form edits; shown under the main button. */
  remove?: { label: string; onClick: () => void };
}

/**
 * The actions of a form in a `ResponsiveDrawer`. On a phone they are the dark part at the bottom of
 * the page (UI.md 1.3); the fields scroll behind it, so Save is in sight with the keyboard open.
 */
export function SheetSubmit({ children, busy, disabled, hint, remove }: SheetSubmitProps) {
  return (
    <div className="flex flex-col gap-2 max-md:sticky max-md:bottom-0 max-md:z-10 max-md:-mx-4 max-md:mt-auto max-md:rounded-t-[var(--radius-sheet)] max-md:px-4 max-md:pt-4 max-md:pb-[calc(1rem+env(safe-area-inset-bottom))] max-md:on-panel">
      {hint !== undefined && (
        <p aria-live="polite" className="min-h-4 text-center text-caption text-text-muted">
          {hint}
        </p>
      )}
      <Button type="submit" size="lg" busy={busy} disabled={disabled}>
        {children}
      </Button>
      {remove !== undefined && (
        <Button type="button" variant="danger-ghost" disabled={busy} onClick={remove.onClick}>
          {remove.label}
        </Button>
      )}
    </div>
  );
}
