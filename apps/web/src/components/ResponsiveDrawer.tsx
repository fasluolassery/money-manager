import type * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog.js";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer.js";
import { useCloseOnBack } from "@/lib/close-on-back.js";
import { useAboveKeyboard } from "@/lib/use-above-keyboard.js";
import { useMediaQuery } from "@/lib/use-media-query.js";
import { useReturnFocus } from "@/lib/use-return-focus.js";

/** A toast lies outside the form, but using its buttons must not close the form (UI.md 7.2). */
function keepOpenForToasts(event: Event) {
  const { target } = event;
  if (target instanceof Element && target.closest("[data-sonner-toaster]")) event.preventDefault();
}

interface ResponsiveDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/**
 * Bottom sheet (vaul Drawer) on phones; centred Dialog from md up (UI.md 5.3, 4.8).
 * Every create/edit form uses this component (UI.md 1.6).
 */
export function ResponsiveDrawer({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
}: ResponsiveDrawerProps) {
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const returnFocus = useReturnFocus(open);
  const aboveKeyboard = useAboveKeyboard(open && !isDesktop);
  useCloseOnBack(open, () => onOpenChange(false));

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="flex max-h-[90dvh] max-w-md flex-col gap-3"
          onCloseAutoFocus={returnFocus}
          onInteractOutside={keepOpenForToasts}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {/* A form taller than the window scrolls under its title, clear of the round corners. */}
          <div className="-mx-6 min-h-0 overflow-y-auto px-6 py-1">{children}</div>
          {footer && <DialogFooter>{footer}</DialogFooter>}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    // vaul's own keyboard handling loses track when the keyboard opens in steps, so it is off.
    <Drawer open={open} onOpenChange={onOpenChange} repositionInputs={false}>
      <DrawerContent
        className="pb-safe"
        style={aboveKeyboard}
        onCloseAutoFocus={returnFocus}
        onInteractOutside={keepOpenForToasts}
      >
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        {/* A form taller than the screen scrolls under its title (UI.md 5.3). */}
        <div className="min-h-0 scroll-pb-24 overflow-y-auto px-4 pt-1 pb-2">{children}</div>
        {footer && <DrawerFooter>{footer}</DrawerFooter>}
      </DrawerContent>
    </Drawer>
  );
}
