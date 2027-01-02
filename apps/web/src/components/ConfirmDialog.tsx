import type * as React from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog.js";
import { buttonVariants } from "@/components/ui/button.js";
import { useCloseOnBack } from "@/lib/close-on-back.js";
import { useReturnFocus } from "@/lib/use-return-focus.js";
import { cn } from "@/lib/utils.js";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  /** Label for the confirm action button — must describe the action, never "OK" (UI.md 9.2). */
  confirmLabel: string;
  onConfirm: () => void;
  /** Extra content between the description and the buttons, e.g. a picker the action needs. */
  children?: React.ReactNode;
  /** Keeps the confirm button off until the content is complete. */
  confirmDisabled?: boolean;
  /** Leaves the dialog open after confirm, for an action that closes it once it has finished. */
  stayOpen?: boolean;
}

/**
 * Destructive confirmation dialog (UI.md 5.3, 9.2).
 * Cancel has focus by default; confirm uses the destructive variant.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  onConfirm,
  children,
  confirmDisabled = false,
  stayOpen = false,
}: ConfirmDialogProps) {
  const returnFocus = useReturnFocus(open);
  useCloseOnBack(open, () => onOpenChange(false));
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent onCloseAutoFocus={returnFocus}>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        <AlertDialogFooter>
          {/* Cancel is first in DOM (flex-row-reverse puts it last visually) and receives autoFocus per UI.md 9.2 */}
          <AlertDialogCancel autoFocus>Cancel</AlertDialogCancel>
          <AlertDialogAction
            className={cn(buttonVariants({ variant: "destructive" }))}
            onClick={(event) => {
              if (stayOpen) event.preventDefault();
              onConfirm();
            }}
            disabled={confirmDisabled}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
