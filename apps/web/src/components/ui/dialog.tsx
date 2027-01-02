import * as DialogPrimitive from "@radix-ui/react-dialog";
import { ChevronLeft, X } from "lucide-react";
import { m } from "motion/react";
import * as React from "react";
import { pageRise } from "@/lib/motion.js";
import { cn } from "@/lib/utils.js";

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      "fixed inset-0 z-50 bg-black/40 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
      className,
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "fixed left-[50%] top-[50%] z-50 grid w-full max-w-lg translate-x-[-50%] translate-y-[-50%] gap-4 bg-surface p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%] data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%] sm:rounded-lg",
        className,
      )}
      {...props}
    >
      {children}
      <DialogClose className="absolute right-4 top-4 rounded-sm after:absolute after:-inset-3.5 opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none data-[state=open]:bg-accent data-[state=open]:text-muted-foreground">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogClose>
    </DialogPrimitive.Content>
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

/** The top of a page on a phone: its round Back or Close button, then `children`. */
function DialogPageBar({
  button = "Back",
  onBack,
  children,
}: {
  button?: "Back" | "Close";
  /** Goes back a step inside the page, instead of closing it. */
  onBack?: () => void;
  children: React.ReactNode;
}) {
  const Icon = button === "Back" ? ChevronLeft : X;
  return (
    <div className="flex shrink-0 items-center gap-3 px-4 py-3">
      <DialogClose
        aria-label={button}
        onClick={(event) => {
          if (onBack === undefined) return;
          event.preventDefault();
          onBack();
        }}
        className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface text-text"
      >
        <Icon className="icon-content" aria-hidden />
      </DialogClose>
      {children}
    </div>
  );
}

/** A dialog that fills a phone's screen, with Back beside its title (UI.md 5.3). */
function DialogPage({
  title,
  description,
  ownBar,
  children,
  style,
  ...props
}: Omit<React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>, "title"> & {
  title: string;
  description?: string;
  /** The content draws its own `DialogPageBar`; the title is for screen readers only. */
  ownBar?: boolean;
}) {
  return (
    <DialogPortal>
      {/* Nothing of it shows; it stops the page behind from scrolling. */}
      <DialogOverlay className="bg-transparent" />
      <DialogPrimitive.Content asChild {...props}>
        <m.div
          {...pageRise}
          style={style}
          className="fixed inset-0 z-50 flex flex-col bg-background pt-safe"
        >
          {ownBar ? (
            <>
              <DialogTitle className="sr-only">{title}</DialogTitle>
              {children}
            </>
          ) : (
            <>
              <DialogPageBar>
                <DialogTitle className="min-w-0 text-heading text-text">{title}</DialogTitle>
              </DialogPageBar>
              {/* The fields scroll under the title, and a form reaches the bottom even when short. */}
              <div className="flex min-h-0 grow scroll-pb-32 flex-col gap-4 overflow-y-auto overscroll-contain px-4 pt-1 pb-6 has-[form]:pb-0 [&>form]:shrink-0 [&>form]:grow">
                {description !== undefined && (
                  <DialogDescription className="text-body text-text-muted">
                    {description}
                  </DialogDescription>
                )}
                {children}
              </div>
            </>
          )}
        </m.div>
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)}
      {...props}
    />
  );
}
DialogHeader.displayName = "DialogHeader";

function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2", className)}
      {...props}
    />
  );
}
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn("text-lg font-semibold leading-none tracking-tight", className)}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPage,
  DialogPageBar,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
