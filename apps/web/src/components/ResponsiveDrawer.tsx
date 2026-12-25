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
import { useMediaQuery } from "@/lib/use-media-query.js";
import { useReturnFocus } from "@/lib/use-return-focus.js";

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

  if (isDesktop) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* Tall forms (the edit sheet with More open) scroll inside the dialog on short screens. */}
        <DialogContent
          className="max-h-[90dvh] max-w-md overflow-y-auto"
          onCloseAutoFocus={returnFocus}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          {children}
          {footer && <DialogFooter>{footer}</DialogFooter>}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent onCloseAutoFocus={returnFocus}>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        {/* A form taller than the screen scrolls under its title (UI.md 5.3). */}
        <div className="min-h-0 overflow-y-auto px-4 pt-1 pb-2">{children}</div>
        {footer && <DrawerFooter>{footer}</DrawerFooter>}
      </DrawerContent>
    </Drawer>
  );
}
